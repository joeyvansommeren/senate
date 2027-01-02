// The words of the rules. Everything in State is saved, so its field names must stay the same.
// A "beat" in the code is a "round" for the player: the fixed walk of a hawker, a watchman or a builder.

import type { BeautyTool, BeautyWord, PieceKind } from '../data/beauty';
import type { Colour } from '../data/circus';
import type { CoinPicture } from '../data/coin';
import type { CrossingKind } from '../data/crossings';
import type { EliteLevel } from '../data/elite';
import type { PoetVisit } from '../data/episodes/five';
import type { EventKey, Outcome } from '../data/events';
import type { God } from '../data/gods';
import type { HullKind } from '../data/hulls';
import type { Level } from '../data/levels';
import type { Dues, PostKind } from '../data/posts';
import type { RockField } from '../data/rockFields';
import type { Part } from '../data/sagas/form';
import type { ShoreKind } from '../data/shore';
import type { Back, Programme, Seats, Show } from '../data/theatre';
import type { Enemy, Engine } from '../data/war/enemies';
import type { Piece } from '../data/war/pieces';
import type { OurUnit } from '../data/war/units';
import type { WallPart } from '../data/war/walls';
import type { Ware } from '../data/wares';
import type { WEATHER_YEARS } from '../data/weather';
import type { Fight } from './war/fight';

/** story: the episodes. freePlay: the full economy, no goals and no end. test: goods never run out, buildings are ready
 * at once. What each mode does is in src/data/modes.ts. */
export type Mode = 'story' | 'freePlay' | 'test';

export type Kind =
  | 'plot'
  | 'patron'
  | 'elite' // the house of a rich family
  | 'well'
  | 'fountain'
  | 'shrine'
  | 'baths'
  | 'store'
  | 'food'
  | 'goods'
  | 'yard'
  | 'watch'
  | 'kiln'
  | 'family' // the house of the potter: grain store and first kiln
  | 'quarry'
  | 'claypit'
  | 'forester'
  | 'granary'
  | 'farm'
  | 'bakery'
  | 'farmhouse' // with the fields that the player lays around it
  | 'pump' // lifts water into a ditch
  | 'winePress' // with the vines that the player plants around it
  | 'olivePress' // and with olive trees
  | 'beans' // the bean field
  | 'pigs'
  | 'sheep'
  | 'landing' // the boats of the fishers
  | 'quay' // the barge from Pisae
  | 'weaver'
  | 'shieldshop' // these four only in a town that knows raids: data/war
  | 'warsmithy'
  | 'armoury'
  | 'drillfield'
  | 'surgeon'
  | 'horseyard'
  | 'signaltower'
  | 'engineyard'
  | 'shipshed'
  | 'slip' // the shipyard
  | PostKind // the port and the inn at the gate: data/posts.ts
  | ShoreKind // life from the water: data/shore.ts
  | 'ironworks' // furnaces beside the ore: data/iron.ts
  | 'brewhouse' // of the man from over the pass, only at Comum
  | 'brickyard'
  | 'camp' // of the builders of great works
  | 'greatBronze'
  | 'greatTemple'
  | 'circus'
  | 'greatArch'
  | 'peaceAltar'
  | 'fountainWall'
  | 'greatCircus'
  | 'colosseum'
  | 'amphitheatre'
  | 'forum'
  | 'library'
  | 'roundTomb'
  | 'greatSundial'
  | 'lighthouse'
  | 'conduit' // the old water channel with its tower
  | 'temple'
  | God // one temple for each: data/gods.ts
  | 'aqueduct'
  | 'marketHall'
  | 'theatre'
  | 'mint'
  | 'clerks'
  | 'goldWasher' // at a slow stretch of the stream, only at Comum
  | 'largeBaths';

export type Good =
  | 'grain'
  | 'bread'
  | 'vegetables'
  | 'barley'
  | 'beans'
  | 'pork'
  | 'fish'
  | 'clay'
  | 'wood'
  | 'pottery'
  | 'wool'
  | 'cloth'
  | 'stone'
  | 'wine'
  | 'oil'
  | 'beer'
  | 'brick'
  | 'bronze'
  | 'marble'
  | 'silver'
  | 'iron'
  | 'shellfish'
  | 'salt'
  | 'sauce';
/** Food of one family is the same meal: porridge and bread are both grain. */
export type FoodFamily = 'vegetables' | 'grain' | 'beans' | 'pork' | 'fish' | 'shellfish';
/** Units of each good. 20 units are 1 load. */
export type Stock = Partial<Record<Good, number>>;

export type Need =
  | 'water'
  | 'food'
  | 'bread'
  | 'fountain'
  | 'shrine'
  | 'goods'
  | 'repair'
  | 'baths'
  | 'watch'
  | 'quiet'
  | 'air'
  | 'variety' // a meal that is not grain
  | 'cloth'
  | 'pleasant'
  | 'fine' // the surroundings of a Handsome house
  | 'thirdFood'
  | 'newCloth'
  | 'moreWater';

/** A service that comes to the door. */
export type Service = 'food' | 'goods' | 'yard' | 'watch';
/** A place that people walk to. A well and a fountain are both 'water'. */
export type Errand = 'water' | 'shrine' | 'baths';

/** A building. A home is a building of the kind 'plot'. */
export interface Bld {
  /** To which side of the map it looks. Only a building that is longer than wide has it, and 0 is left out. */
  front?: number;
  id: number;
  kind: Kind;
  x: number;
  y: number;
  /** A quay or a port that somebody placed by the rules of plan 38. An older one keeps the ways of its ships, its piles and its dues. */
  roomy?: true;

  // homes
  /** A family lives here. */
  live: boolean;
  /** Quality, 0 to 3, or 4 for a Handsome house. */
  q: number;
  floors: number;
  /** Months in a row without everything that its quality needs. */
  bad: number;
  /** Months left of each visit. */
  got: Record<Service | 'bread', number>;
  /** The ids of the places this home walks to. */
  at: { [errand in Errand]?: number };

  /** Only a house of the kind 'elite'. */
  house?: EliteHouse;

  // all other buildings
  staffed: boolean;
  /** Free people who help: at a quarry in winter, at a farmhouse in the harvest. */
  helpers?: number;
  /** The ids of the rounds that it walks. */
  beats: number[];
  /** The store that it fetches from. */
  src?: number;

  // building, goods and work
  /** Ticks until the building site is finished. 0 = finished. */
  site: number;
  /** The player stopped it: no hands, no work. */
  paused: boolean;
  stock: Stock;
  /** A home: good months in a row. Settled from SETTLE_MONTHS on. */
  calm: number;
  /** A home: months in a row without food. */
  hungry: number;
  /** A home that improves: ticks of scaffolding left. */
  change: number;
  fire?: Firing;
  crop?: Crop;
  work?: Work;
  theatre?: Theatre;
  /** The temple of one of the eight: does its god like this ground? Asked once a month. The month since the start in which it
   * opened, and the year of its last feast. */
  god?: { whole: boolean; opened?: number; feast?: number };
  /** A shop that makes arms: what is on its bench. The work itself is in "work", as one stage. */
  lot?: Piece;
  /** The circus. "off": the player wants no races this year. The last day: who won, and how many homes keep it in mind. */
  /** The amphitheatre. "next": whom the player invites, or nobody. The last day: who came, and if that town thanks us for a year. */
  games?: {
    next?: Partner | 'nobody';
    last?: { tick: number; partner: Partner; strangers: number; sales: number; thanks?: true; all?: true };
  };
  races?: { off?: true; last?: { tick: number; won: Colour; homes: number; sales?: number } };
  /** A shipyard: the hull on its stocks. "home": the landing that waits for this boat. "mends": the id of the ship that lies there, and
   * "sail" that she needs only a sail. */
  hull?: { kind: HullKind; home?: number; mends?: number; sail?: true };
  /** A household remembers a visit until this tick. Never a need. */
  joyUntil?: number;
  /** The same for the race day of the circus. It counts beside a play. */
  raceUntil?: number;
  /** An aqueduct: the tiles from its spring to its tower, the tower not included. */
  line?: number[];
  /** Baths: the water is warm until this tick. */
  heatedUntil?: number;

  // free play only
  /** Danger of fire, 0 to 100. "fire" is the firing of a kiln. */
  heat?: number;
  /** The month in which a watchman last came to the door. */
  watched?: number;
  /** The month in which it was built again after a fire. */
  risen?: number;
  /** A store or a granary: what the player ordered. A good that is not here has its order from FIRST_ORDERS. */
  orders?: Partial<Record<Good, StoreOrder>>;
  /** Ticks with all its workers that have not given anything yet: see effort.ts. */
  effort?: number;
  /** A quarry that cuts the rock in the land: see pit.ts. */
  dig?: Dig;
  /** Ironworks: the place in data/iron.ts whose ore they burn. */
  ore?: string;
  /** At the water: they go on when half of it is gone. */
  takes?: 'all';
  /** An oyster bed: for so many months it has been growing. */
  grown?: number;
  /** A sauce yard: units that it can still make with the salt in its vats. */
  brine?: number;
  /** A bean field, a herd or a landing: how this year goes. */
  season?: Season;
  /** A farmhouse: hand-months of cutting that are done, but not enough yet for the next tile. */
  reaped?: number;
  /** A farmhouse: thousandths of a unit that its fields gave, not enough yet for a whole one. */
  bits?: Stock;
  /** Oaks or meadow that belong to this herd and to no other one. */
  land?: number[];
  /** A home: its last meals, the newest last: three, or six for a table with three kinds of food. */
  meals?: Good[];
  /** A home: how many meals ago vegetables were on the plate, also beside bread or fish. */
  greens?: number;
  /** A home: units of food that lie there. */
  pantry?: Stock;
  /** Of the vegetables here (in the pantry at a home), how many were picked last month. */
  oldVegetables?: number;
  /** A home: months that its cloth still lasts. */
  cloth?: number;
  /** A home: months that its oil, its fish sauce, its wine and its beer still last. */
  sauce?: number;
  oil?: number;
  wine?: number;
  beer?: number;
  /** A press: what its people did in this season. */
  press?: Pressing;
  /** A family is named when its home becomes Handsome or it speaks for a street. See data/families.ts. */
  family?: number;
  /** The family name over the covered walk at this building. Zero is a name too. */
  portico?: number;
  /** A family that came in answer to a letter. */
  invited?: true;
}

/** What a store does with a good. "loads" counts for takes and fetches, and is the most that it wants to have.
 * "clears" becomes "refuses" when the last unit is gone. */
export interface StoreOrder {
  kind: 'takes' | 'fetches' | 'refuses' | 'clears';
  loads: number;
}
/** The present year of a building that gives something in some months only. */
export interface Season {
  /** The month since the start of the town in which it began. */
  since: number;
  /** The building came when it had begun already, so it cannot give all. */
  late?: boolean;
  /** Months with all workers and all land, in parts. */
  worked: number;
  /** Units that it gave. */
  given: number;
}

/** One firing of a kiln. */
export interface Firing {
  ticksLeft: number;
}
/** A field in this year. All from 0 to 1. */
export interface Crop {
  /** Staffed months from March to June, as a part of what a full field needs. */
  grown: number;
  /** The part of the field that is cut and carried in. */
  cut: number;
  /** Extra hands on the field now. */
  hands: number;
}
/** A great work, which goes up in stages. */
export interface Theatre {
  back: Back;
  seats?: Seats;
  /** A family number keeps the name even if the house goes. */
  statue?: 'actor' | number;
  front?: 'street' | number;
  programme: Programme[];
  last?: Performance;
  /** The shows of the last twelve months and the last one of each kind, the newest last. Who has seen a play this year does
   * not run to the next one. */
  past?: { tick: number; show: Show }[];
  /** The troupe is on its way for this show. What the street hoped for on the day of the call counts, whatever happens in
   * between. */
  called?: { tick: number; show: Show; hoped?: true };
  /** So many shows were played here. Lyde has something new to tell each time. */
  shown?: number;
}

export interface Performance {
  tick: number;
  show: Show;
  /** 1 for the first show of its kind in twelve months. */
  run: number;
  /** It was the show that the street hoped for. */
  hoped?: true;
  feeling: 'glad' | 'hungry' | 'unpaid';
  locals: number;
  strangers: number;
  sales: number;
  /** District names as they were on the day. An empty name means outside the districts. */
  districts: { name: string; people: number }[];
}

export interface Work {
  /** The water bridge has stone piers. The first pipe is a separate choice. */
  stone?: true;
  /** Its town builds with bricks where an older one takes plates or clay: data/bricks.ts. */
  brick?: true;
  /** Finished stages. */
  done: number;
  /** The next stage has begun and its coins are paid. */
  running: boolean;
  /** Ticks of work left in this stage. */
  ticksLeft: number;
  /** Goods that arrived for this stage. */
  got: Stock;
  /** What the player answered at the stage that asks a question. */
  answer?: string;
  /** Trees that its builders felled: their tiles, and the units that went into the work or still lie beside it for the stores. "young":
   * as long as Undo can give them back, the month in which those that were growing again had been cut. */
  trees?: { tiles: number[]; into: number; over: number; young?: Record<number, number> };
  /** Whose house a great temple is. It is chosen with the first stage. */
  god?: God;
  /** The builders of the next stage are there. Only for a hall that goes on selling beside them. */
  crew?: boolean;
  /** The player asked for twice the hands, for all stages. "second": they are there now. */
  double?: true;
  second?: true;
  /** The month since the start in which the last cart brought this good to the running stage. */
  came?: Partial<Record<Good, number>>;
  /** A great work: when they build. Without it they build when hands are free. */
  when?: 'winter' | 'first';
  /** A great work: pieces of this stage that are paid, and people without other work who help there now. */
  paid?: number;
  hands?: number;
  /** Who comes for this stage: the month in which they set out, or that they are here, or that they went home hungry. "hungry" are
   * months without food. */
  master?: { due?: number; here?: true; away?: true; hungry?: number };
  /** A great work: the stage that runs, and its work, its pieces and their loads when it began. A later version may ask another bill
   * for it: see greatBills.ts. */
  bill?: { stage: string; ticks: number; pieces: number; loads: Good[] };
  /** A giant in its first stage: what the small work was that it grew from, and the streets that lay on its ground. */
  small?: {
    roads: Record<number, number>;
    answer?: string;
    trees?: Work['trees'];
    ready?: number;
    inUse?: true;
  };
  /** The Colosseum: what the player put behind the lowest arches of each quarter, in the order of its stages. */
  quarters?: string[];
  /** A great work: the month in which it was finished, and after some years that the town has taken it into use. */
  ready?: number;
  inUse?: true;
  /** Whose name stands on the beam of the temple. */
  name?: string;
}

export interface Beat {
  id: number;
  tiles: number[];
  /** A street on the way is gone. */
  broken: boolean;
}

export type Job =
  | 'round'
  | 'cart'
  | 'resident'
  | 'mover'
  | 'merchant' // comes from outside, with an ox cart
  | 'hand'
  | 'herder' // with a flock or some pigs
  | 'woodman' // to a tree and back
  | 'ox' // from a quarry to a great block and back
  | 'farmer' // to a field and back
  | 'boat' // to the nets and back, on the water
  | 'barge' // the merchant on the water
  | 'stranger' // comes to the temple of a god and is gone
  | 'master' // comes to a camp for one stage of a great work
  | 'pedlar'; // sits at a shop for some days
/** The work of a yard and its gang at the rock. All of it in ticks of one hand. */
export interface Dig {
  /** The tile that they cut now, and the work that is in it. */
  tile?: number;
  cut: number;
  /** Where a great block lies beside the pit until the ox cart comes. */
  loose?: number;
  /** The block is on the ox cart. */
  cart?: true;
  /** The work that is in the block in the yard. */
  block?: number;
}

export interface Walker {
  /** Afternoon tick on the troupe cart and the residents going to this show. */
  show?: number;
  /** People walking together from one home. */
  party?: number;
  id: number;
  job: Job;
  /** This mover goes out through the gate: the tax was heavy for too long. */
  leaves?: true;
  /** This mover carries an invitation from the town. */
  invited?: true;
  path: number[];
  /** Where on the path. */
  i: number;
  /** Ticks since the last tile. */
  t: number;
  /** Ticks to stand still. */
  wait: number;
  /** The building it belongs to. */
  bld: number;
  beat?: number;
  /** A hawker: floors that still can get something. A resident, a herder, a boat or a woodman: 1 on the way home. A
   * woodman: 2 while he fells his tree, 3 while he trims it. An ox: 2 while they lift the block on the cart,
   * 1 on the way home, 3 while the crane lifts it down. */
  left?: number;
  /** Where a resident, a cart or a farm hand goes: the id of a building. A woodman: the tile of his tree. A farmer: the tile
   * of his field. An ox: the tile of the block. */
  place?: number;
  /** What a cart, a merchant or a farm hand carries now. */
  carry?: Good;
  oldVegetables?: number;
  units?: number;
  /** An empty cart on its way: it loads no more than this. */
  wanted?: number;
  /** A guest of the feast: ticks that he stays at the temple. */
  stays?: number;
  /** The temple of that feast, or the circus or the altar of peace, from his arrival there until he is home. Where Ceres is alone
   * nobody can mistake it, so there it is left out, and the saves of such a town stay as they are. */
  feastAt?: number;
  /** Free play: what a merchant or a barge came for. */
  trip?: TradeTrip;
}

// ---------- trade in free play ----------
/** Those of the map, who come from the first day on. */
export type HomePartner = 'pisae' | 'cortona' | 'mediolanum' | 'clavenna';
/** Those who come once there is a place for them: see data/posts.ts. */
export type GuestPartner =
  | ('volaterrae' | 'perusia' | 'luca' | 'bononia' | 'ticinum' | 'bergomum')
  | ('puteoli' | 'massilia' | 'utica' | 'florentia' | 'raetia');
export type Partner = HomePartner | GuestPartner;
/** One order for each partner and good. sell: what is over so many loads. buy: when there are fewer loads than this. */
export interface TradeOrder {
  kind: 'none' | 'sell' | 'buy';
  loads: number;
  /** It waits for the usual price or a better one, or for a really good one. Without it the town takes any price. */
  when?: 'usual' | 'best';
}
/** How much silver is in a silver coin. */
export type SilverMix = 'full' | 'quarter' | 'half';
/** What a kind of home is asked: see data/taxes.ts. */
export type Rate = 'none' | 'light' | 'usual' | 'heavy';
/** Bare to Decent, Comfortable and better, and the houses of rich families. */
export type TaxClass = 'small' | 'good' | 'great';
/** Orders and totals are there for the partners of this map only: see partnersOf() in src/data/trade.ts. */
export interface Trade {
  orders: Record<Partner, Partial<Record<Good, TradeOrder>>>;
  /** The year of the limits below. They start again on 1 January. */
  year: number;
  /** Units that partners paid for since 1 January. Older saves have none: ask paidUnits() in trade.ts. */
  paid?: number;
  /** Units of this year, those that carts were promised included. */
  done: Record<Partner, { sold: Stock; bought: Stock }>;
  /** What came in and was not sold again, the oldest first. Absent until the first purchase: see resale.ts. */
  bought?: BoughtLoads;
  /** Goods that found no room on the last cart of a partner, and the month since the start in which that began: see secondCart.ts. */
  behind?: Partial<Record<Partner, Partial<Record<Good, number>>>>;
  /** Orders as they were before the player changed them in this month. Other towns go by these for a while. */
  before?: (TradeOrder & { partner: Partner; good: Good; month: number })[];
}
/** One visit. It is planned when the cart comes through the gate, and everything in it is promised from then on. */
/** Units that came from a partner or a pedlar in this month since the start, and the coins that the town had of them on that day. */
export interface BoughtUnits {
  month: number;
  units: number;
  coins: number;
}
export type BoughtLoads = Partial<Record<Good, BoughtUnits[]>>;
export interface TradeTrip {
  /** Older journeys record only the year. */
  month?: number;
  partner: Partner;
  /** The year in which it left. Its goods count for the limits of this year. */
  year: number;
  /** The places that he still goes to, the next one first. */
  stops: TradeStop[];
  /** What he bought from the town. He pays when he leaves the map. */
  load: Stock;
  /** The ids of the stores that this came from. They take it back if he cannot leave. */
  from?: number[];
  /** The id of our own ship, if she sails for us. */
  own?: number;
  /** Coins for a load of what he takes, as he named them when he set out. Only where prices move: see prices.ts. */
  pays?: Stock;
  /** The same for a load that the town had bought, where that is another price. */
  plain?: Stock;
  /** The part of his load that is for the order of the year. It does not count for the limits. */
  ordered?: { good: Good; units: number };
  /** The part of his load that the town had bought itself: see resale.ts. */
  resold?: BoughtLoads;
  /** Coins of dues that he paid for his load. He gets them back if it stays here. */
  dues?: number;
}
export interface TradeStop {
  /** The id of a store. */
  place: number;
  good: Good;
  units: number;
  /** in: the town buys it. out: the town sells it. */
  way: 'in' | 'out';
  /** These units are for the order of the year. */
  forOrder?: true;
  /** Coins for a load, if he named another price than the usual one when he set out. */
  price?: number;
  /** December of the yearly order that bought this grain. */
  winter?: number;
}

/** Who gets workers first. The player puts these in his own order. */
export type StaffGroup = 'food' | 'stores' | 'works' | 'workshops' | 'services';

export interface State {
  mode: Mode;
  /** The key of the map. */
  map: string;
  /** Trees and loose rocks cleared by hand. Absent until the first removal. */
  cleared?: number[];
  /** Ground that was cut to the level of a great work, by tile. It stays so when the work is given up. */
  levelled?: Record<number, number>;
  tick: number;
  money: number;
  /** One number for each tile: 0 = no street, 1 = earth, 2 = gravel, 3 = stone, 4 = fitted paving for carts. */
  roads: number[];
  blds: Bld[];
  beats: Beat[];
  walkers: Walker[];
  /** The next free id. */
  next: number;
  /** For the chance in the rules. */
  seed: number;
  /** The tick on which the goal was reached, 0 = not yet. */
  won: number;
  /** Rounds improve by themselves. */
  auto: boolean;
  policy: Policy;
  /** Units made and used in each of the last 12 months, the newest last. */
  flows: Record<Good, { made: number[]; used: number[] }>;
  /** Null in free play and on the test maps. */
  story: Story | null;
  /** Null in the story and on the test maps. */
  freePlay: FreePlay | null;
  /** Coins of the last 12 months, the newest last. Only for the player, see coins.ts. Older saves have none. */
  coins?: Partial<Record<CoinKind, number[]>>;
}

/** The two ends are land tiles. Everything between them is still water. */
export interface Crossing {
  id: number;
  kind: CrossingKind;
  from: number;
  to: number;
  /** Street tiles laid with the crossing. Earlier streets stay when it goes. */
  laid: number[];
  ticksLeft: number;
  closed: boolean;
  staffed: boolean;
  /** Counted from zero. With ticks left, this bay is being mended. */
  damagedBay?: number;
  /** The month in which a timber deck was finished or mended. A deck without it is from before the quarries. */
  since?: number;
  /** Ticks of work until this timber bridge stands on stone. Carts go on meanwhile. */
  masons?: number;
  /** Where the ferry will be, and the first tick it can leave again. */
  sailing?: { to: number; until: number };
  /** Completed trips, in the month since the start of the town. */
  month: number;
  carts: number;
  people: number;
}

// These small buildings have no doors, stock or rounds. A wall owns a border, never a tile.
export interface BeautyBuilding {
  id: number;
  kind: PieceKind;
  /** Upper left tile, or the lesser tile number of a border. */
  tile: number;
  across?: number;
  /** The deed or great work to which this memorial belongs. */
  honour?: string;
  /** The last month in which a gardener worked here. Gone when the garden has run wild. */
  tended?: number;
}

/** One continuous line from a fresh bank or a tower. */
export interface Ditch {
  /** The water tile or tower foot at the head. Only the land tiles cost coins. */
  source: number;
  tower?: true;
  /** The water tile from which a pump lifts. Then the head is a tile of that pump. */
  pump?: number;
  tiles: number[];
  /** A final cut into a lower bed, for a drain on flat land. */
  outlet?: number;
}
export interface Irrigation {
  ditches: Ditch[];
  troughs: number[];
}
export interface District {
  name: string;
  /** Ground stays in its district even when a building goes. */
  tiles: number[];
}

export type FieldCrop = 'barley' | 'beans' | 'wheat' | 'millet' | 'vegetables';
/** One tile of a crop. */
export interface Field {
  crop: FieldCrop;
  /** The farmhouse whose people work it, 0 = nobody. */
  farm: number;
  /** 0 to 1000: how tall it stands in this season. */
  grown: number;
  /** Thousandths of a unit that it will give, as much as grew on this ground. */
  made: number;
  /** It is cut, or what still stood there is lost. */
  cut?: true;
}

export type Plant = 'vine' | 'olive';
/** One vine or one olive tree. It stays for years. */
export interface Grove {
  plant: Plant;
  /** The press whose people tend it, 0 = nobody. */
  press: number;
  /** The month in which it was planted, counted as in town.month(). It can lie before the first month of the town. */
  since: number;
  /** The month in which the season began in which it was picked last. */
  picked?: number;
}
export interface Pressing {
  /** Months of care in this season. */
  tended: number;
  /** Months of picking that are not a whole plant yet. */
  work: number;
  /** Thousandths of a unit that are not a whole unit yet. */
  bits: number;
  /** Units of wine in closed jars, until they are opened. */
  jars: number;
}
export interface Names {
  family?: string;
  town?: string;
}

/** What only free play has. */
export interface FreePlay {
  /** Vines and olive trees by their tile. Undefined before the first one. */
  groves?: Record<number, Grove>;
  /** What the player called his family and his town. Without them it is Vibius, and the place. See names.ts. */
  names?: Names;
  /** Months in which the gardens lacked a gardener. After two of them they go before the helpers of a harvest. */
  gardensWait?: number;
  /** This town knows barley. An older one keeps the crops that it began with. */
  barley?: true;
  /** The baker asked: "Half barley until the harvest?" Gone when there is grain enough again. */
  loaf?: 'asked' | 'mixed' | 'refused';
  /** Some springs are dry here: the months in which the first one and the last one began, counted from the first day. */
  drought?: { first?: number; last?: number };
  /** This town knows snow. When it falls follows from the date: see weather.ts. */
  snow?: true;
  /** The river can rise here: the September in which it did so last, counted from the first day, and the coins of that time. */
  flood?: { last?: number; paid?: number };
  /** The October of the last storm, the coins for tiles, and the trees that fell. */
  storm?: { last?: number; paid?: number; trees?: number };
  /** The fields of a town with farmhouses, by their tile. A town from before them has none, and keeps its old farms. */
  fields?: Record<number, Field>;
  /** The bills of this town ask for bricks. Set on its first day and never later: see bricks.ts. */
  bricks?: true;
  /** The pale rock of this town gives marble, and not stone: see marble.ts. Set on its first day. */
  marble?: true;
  irrigation?: Irrigation;
  /** Months of drainage per original marsh tile. Finished fields stay good. */
  drained?: Record<number, number>;
  /** Calendar year of each first opening. Older saves have no record of it. */
  opened?: Partial<Record<'baths' | 'channel' | 'temple', number>>;
  districts?: District[];
  /** Chosen only on the first day. No field means Roman, also in old saves. */
  readonly level?: Level;
  /** Its level has rules of its own, and not only other coins: see LEVEL_RULES. Steady has none, and an old town neither. */
  readonly levelRules?: true;
  /** Last year an empty town got help, and the next building number when it did. */
  restartGift?: { year: number; next: number };
  /** The last warning: its month, the roof while it is in danger, the roof next to it that could burn too, how
   * many roofs burnt, and if a watchman put it out. */
  fire?: { month: number; id?: number; neighbour?: number; burnt?: 1 | 2; saved?: true };
  /** The month from which roofs can get hot. A town from before there was fire gets it when it opens: see fireOldTown(). */
  fireFrom?: number;
  ruins?: Ruin[];
  /** Families whose ruin was cleared, while they look for another door. */
  homeless?: Homeless[];
  crossings?: Crossing[];
  /** The best homes want Pleasant surroundings. Set on the first day of a town and never later: see "beauty" in modes.ts. */
  pleasant?: boolean;
  /** Beautiful things, the oldest one first. The oldest get water and gardeners first. Ask piecesOf(). */
  pieces?: BeautyBuilding[];
  /** Gardeners at work until workers are shared again. */
  gardeners?: number;
  trade: Trade;
  /** Units of our goods on the shelf of each partner, and units of his that we took from it. Both empty again over a year. Set on
   * the first day of a town and never later: without it all prices stand still. See prices.ts. */
  market?: { sold: Record<Partner, Stock>; bought: Record<Partner, Stock> };
  /** The rate that each kind of home pays, and how long they have paid more or less than they are used to. Set on the first day of a
   * town and never later: see taxes.ts. */
  taxes?: { rate: Record<TaxClass, Rate>; strain: Record<TaxClass, number> };
  /** The silver of the mint. Set on the first day of a town and never later: see silver.ts. */
  silver?: {
    /** Ticks that the crew has worked. */
    run?: { mix: SilverMix; worked: number };
    /** Coins of copper that nobody has noticed yet, by the month in which they came out. */
    fresh: { coins: number; month: number }[];
    /** Those that everybody knows. */
    hidden: number;
    /** The month until which full silver gives us a good name. */
    good?: number;
  };
  /** What the town borrowed and what it lent. Set on the first day of a town and never later: see lenders.ts. */
  loans?: {
    /** Coins that are still open, the part of each month, payments that are left, and those that did not come. "holds": the lender
     * takes his part of our taxes himself. */
    owe?: { left: number; part: number; months: number; missed: number; holds?: true };
    /** The first month in which a lender comes again. */
    again?: number;
    /** "due": the month in which it comes back. "late": he asked for a year more, once. */
    lent?: { partner: Partner; coins: number; due: number; late?: true };
  };
  /** A number from 0 to 2^32 - 1, fixed on the first day and never changed. All that looks like chance over the years, news and
   * weather, is drawn from it: the same town always has the same years. Older towns have none. */
  start?: number;
  /** The boatman at the quay and the wolf at the gate may come here. Set on the first day of a town and never later. */
  visits?: true;
  /** What other towns send word of. Set on the first day of a town and never later: see events.ts. */
  news?: NewsBook;
  /** All groups, the most important one first. */
  staffOrder: StaffGroup[];
  /** Workers who are at work now, and the sum of that for each tick since the last pay day. "guestTicks" is that sum for who works in
   * the houses of the colours: the guests pay them, and not the town. */
  pay: { hands: number; workerTicks: number; guestTicks?: number };
  /** Trees that were cut: tile -> the month since the start in which it fell. Grown trees are not in it. */
  felled: Record<number, number>;
  /** Only a town from after this rule. The rock fields that it cuts from the land: see pitLand.ts. */
  pit?: {
    /** Tile -> floors that are cut there. 0: the turf is away. */
    floors: Record<number, number>;
    /** Tile -> the month since the start in which that last changed. */
    since: Record<number, number>;
    /** Field -> the tile where its pit began. */
    first: Record<number, number>;
    /** Tiles where great blocks lie since their yard was pulled down. The next yard fetches them. */
    blocks?: number[];
    /** Loads that nobody will ever have: they were under the chisel when their yard was pulled down. */
    lost?: number;
  };
  /** Rock tile -> whole loads cut here, even after the quarry moves away. */
  cut?: Record<number, number>;
  /** Rock tile -> the month since the start in which its last load was cut. The green comes back from then on. */
  bare?: Record<number, number>;
  /** The opening card that is open, or -1. The clock waits while it is open. */
  card: number;
  /** Too deep in debt, as in the story. */
  ruined: boolean;
  /** Fish caught since March in each fish ground: its first tile -> units. A ground gives only so many a year. */
  fished?: Record<number, number>;
  /** Like those of the story. */
  seen: string[];
  deeds: string[];
  queue: Notice[];
  wall: Notice[];
  /** What a partner asks this year. See townOrder.ts. */
  order?: TownOrder;
  /** Only a new open town. Each map has one partner who sells grain. */
  contracts?: {
    deal?: WinterDeal;
    /** The last December in which each happened. */
    kept?: number;
    broken?: number;
  };
  /** What the town council asks this year. Only from the rank Municipium on. See council.ts. */
  council?: Council;
  /** One council sitting in new free towns. The return visit outlasts the meeting. */
  twoStreets?: { offered?: number; waiting?: WaitingStreet };
  /** Only a new town on a map with gold in its stream: see gold.ts. */
  gold?: {
    /** Stretch of the stream -> coins that still lie in its sand. One that nobody touched is not in it. */
    sand: Record<number, number>;
    /** Coins of dust that wait for the money changer. */
    dust?: number;
    /** The month since the start in which they washed for the last time. The water below is brown for some months. */
    last?: number;
    /** In winter free people go to the quarry first. Without it they go to the gold. */
    stoneFirst?: true;
  };
  /** The small bronze of this town: see coin.ts. */
  coin?: {
    /** "short": nobody can change silver. "passed": others brought bronze. "halved": old coins were cut. "wanted": a picture is
     * chosen, and the mint strikes it. "struck": it is out. */
    state: 'short' | 'passed' | 'halved' | 'wanted' | 'struck';
    /** The month in which that began. For "wanted" the month in which small coins ran short. */
    since: number;
    picture?: CoinPicture;
    /** Ticks that the whole crew has worked on it. */
    worked?: number;
    /** Two of the council, on the other side. */
    names?: CouncilMember[];
  };
  /** The rank of the town, from 0. It only rises. See rank.ts. */
  rank?: number;
  /** What the corner asks for the next rank, since which month, how many plots it wants, and the last
   * month in which it stayed. See rankActs.ts. Undefined
   * until the first Decent home, and in older saves. */
  corner?: { act: string; month: number; plots?: number; kept?: number };
  /** Smoke counts from the walls here: see "evenSmoke" in data/modes.ts. */
  evenSmoke?: true;
  /** The baths of this town burn wood. Towns from before that rule keep their warm water. */
  fuel?: boolean;
  /** The last rank whose card the player has seen. Older saves have none: see openRank() in src/ui/rankCard.ts. */
  rankSeen?: number;
  /** Months in which enough homes were Comfortable. A bad month takes one away. */
  goodMonths?: number;
  /** After the last rank, count consecutive months below the mark, then back above it. */
  restore?: { asked: boolean; months: number };
  /** One family in the annals, and the quality of its house when the year began. */
  pin?: { family: number; q: number };
  /** One family gift in the life of a free town. Dates count months since the start. */
  bench?: FamilyBench;
  /** New open towns only. A family may ask once for land, then many times for a walk. */
  patron?: Patronage;
  /** The gifts of the rich houses. Absent until the first one. */
  elite?: EliteBook;
  /** Only in a town that began with favours. */
  favours?: FavourBook;
  /** What the temples of the eight gods remember. Not there before one of them gave something. */
  gods?: GodBook;
  /** Goods that this town knows beside those of its first day: see data/wares.ts. */
  wares?: Ware[];
  /** Raids, bands and arms. Absent in a town that never knew anything but peace: see sim/war/book.ts. */
  war?: WarBook;
  /** The water lives by its own rules here: the units of fish and shells in each ground, by its first tile. A ground that is not in
   * the list is full. "old": the town is from before these rules. It counts only the shells, from its first building at the shore on. */
  shore?: { stock: Record<number, number>; old?: true };
  /** Ore lies in the land of this town. By place: units that were taken, units that lie on a beach, the month of the last basket, and what
   * the player decided about a tunnel. Set on the first day and never later. */
  iron?: {
    places: Record<
      string,
      { taken: number; lies?: number; last?: number; drained?: true; deeper?: true; closed?: number }
    >;
  };
  /** Who came with an inn or a port, in that order, and what the town asks of each load. Absent until the first one. */
  posts?: { partners: GuestPartner[]; dues?: Dues };
  /** The basilica: what the town had paid for building when the books of the last year closed, the part of it that came back, and how much
   * of it Undo has brought in again since then. */
  bids?: { tick: number; paid: number; share: number; back: number };
  /** What the last pedlar has in his basket, in that month. "taken": somebody bought it. */
  /** "told": the goods of which the sign writer spoke when he brought them. He does not tell the same twice. */
  pedlar?: { month: number; good: Good; units: number; coins: number; taken?: true; told?: Good[] };
  /** Ships that our yard built, the oldest one first. */
  ships?: Ship[];
  /** One harvest year of paid work, only in new open towns. */
  trust?: WorkYear;
  /** One line for each year that has ended, the oldest one first. Its picture is not in the save: see annals.ts. */
  annals?: AnnalYear[];
  /** Only in a town that plays a scenario: see scenario.ts. */
  scenario?: ScenarioBook;
  /** What the goals of an aim or a saga ask of the past year. Absent before the first of them: see counts.ts. */
  counts?: YearCounts;
  /** What the player wants people to say of his town, after the last rank: see aim.ts. */
  aim?: AimBook;
  /** Only in a town that plays a saga: see saga.ts. The rules of the town are those of a free town. */
  saga?: SagaBook;
  /** Units that somebody brought and for which there was no room. They wait at the gate, and come in as soon as a store takes them. */
  atGate?: Stock;
  /** Towns of ours that somebody else looks after: see otherTown.ts. */
  others?: OtherTown[];
  /** Fishing boats that somebody gave, and for which there is no landing yet. */
  boats?: number;
  /** This version could not read its saga. It goes on as a free town in the place where it lies: see settleSaga() and saveNames.ts. */
  wasSaga?: true;
  /** The years on the wall differ from the years that the rules count: from this month on add so many. See calendar.ts. */
  years?: { from: number; add: number }[];
}

/** A saga in this town. Its texts stand in the files: see data/sagas. */
export interface SagaBook {
  id: string;
  /** The month since the start of the town in which the present episode began. */
  began: number;
  /** The present episode, or the last one until the next begins. It keeps its books as a scenario does. */
  book: ScenarioBook;
  /** Parts of the game that still wait. */
  hidden: Part[];
  /** Answers of earlier episodes that the saga remembers. */
  answers: string[];
  done: {
    episode: string;
    state: 'won' | 'lost';
    month: number /** So many years late it had begun. */;
    late?: number;
  }[];
  /** The winter between two episodes passes, and nothing bad happens. */
  between?: true;
  /** The month in which somebody outside the story asked for something. */
  asked?: number;
  /** Another word for each beginning of an episode, also of the same one. Two lives of it never mix: see src/ui/saveCard.ts. */
  mark?: string;
  /** The day of the parting: one word, in his own town and in the other one that he left for. Only two towns with the same word belong
   * together. Nothing else proves it, because the same road can be played twice. */
  parted?: string;
  /** Units that left the town with the last boat. */
  left?: Stock;
  /** Families who left with the last boat. */
  went?: number;
  /** The episode after whose loss the player went on. */
  scar?: string;
  /** So many years later than its file says the present episode began: a missed count costs a year. */
  late?: number;
}

/** A town that the player founded in a saga and that he does not play any more. It was written down when he left it. */
export interface OtherTown {
  name: string;
  map: string;
  /** Units that its boat brings every March. */
  sends: Stock;
  /** The month of the last boat. */
  came: number;
}

/** See counts.ts. */
export interface YearCounts {
  /** Units that were bought, for the same twelve months as the goods in "flows". So what was made here is the rest. */
  bought: Partial<Record<Good, number[]>>;
  /** The month of the last feast that had its offering. */
  feasts: Partial<Record<God, number>>;
  /** Units that each partner has paid for since 1 January of this year. */
  paid?: { year: number; units: Partial<Record<Partner, number>> };
}
/** What an aim has counted. "since" is the month in which it was chosen for the first time. */
export interface AimCount {
  id: string;
  since: number;
  done: string[];
  held: Record<string, number>;
}
/** An aim of one's own. See data/aims.ts for what each of them asks. */
export interface AimBook {
  /** The aim of this town now. "held": good months of a goal that has to last. What is reached stays reached. */
  now?: AimCount;
  /** Aims that were put away, with all that they had counted. Each goes on from there when it is chosen again. */
  kept?: AimCount[];
  /** He was asked once, and that is enough. */
  asked?: true;
  /** What people say already, the oldest first. "seen": its last page was on the screen. */
  past: { id: string; month: number; seen?: true }[];
}

/** A rich house: data/elite.ts. */
export interface EliteHouse {
  /** 0: a plot that waits for a family. */
  level: EliteLevel;
  /** Months in a row with all that the next level asks, or without something that this one asks. */
  good: number;
  bad: number;
  /** The month in which the family left. One keeper stays. */
  shut?: number;
  /** Months that the open pack of each good still lasts. */
  left: Stock;
  /** The month of the last meal of each kind. */
  ate: Partial<Record<FoodFamily, number>>;
  /** The month since which it may give something: that of its last gift, its last fall, or its arrival. */
  gave: number;
}
export interface EliteBook {
  /** The ids of the buildings with a covered walk that one of these houses gave. */
  walks: number[];
  /** The month of the last walk, and of the last gift of any kind. */
  walked?: number;
  given?: number;
  /** This house waits for an answer since that month. */
  ask?: { house: number; month: number };
}

export type Patronage =
  | { months: Record<number, number> }
  | { family: number; home: number }
  | { family: number; house: number; suppliedUntil: number; again: number; walk?: number };

export interface WorkYear {
  months: number;
  unpaid: number;
  last?: number;
  /** Winter shift ticks since payday and since the start of winter. */
  shift: number;
  winter: number;
  hired?: true;
  warning?: { home: number; since: number };
  left?: { home: number; month: number };
}

export interface FamilyBench {
  family: number;
  offered: number;
  /** A replacement on the same tile is a different bench. */
  placed?: { id: number; tile: number; month: number; by: 'door' | 'well' | 'street' };
  /** The family may leave before an answer. Otherwise keep what was true two years after placement. */
  ending?: 'left' | 'tents' | 'gone' | 'kept';
}

/** At the count in Arretium. A town on another map takes these facts, never its buildings. */
export interface HomeCount {
  family: string;
  town: string;
  kilns: number;
  people: number;
  foodMonths: number;
  orderMet: boolean;
  templeOpen: boolean;
  paidDebt: boolean;
}

/** What a scenario remembers. What it asks and tells stands in its file: see src/data/scenarios. */
export interface ScenarioBook {
  poet?: PoetVisit;
  id: string;
  home?: HomeCount;
  /** The river yard at the count, years sent and units still waiting outside full stores. */
  river?: { gate: 'his' | 'both' | 'ours'; years: number; fish: number; pottery: number };
  /** First tick of the unbroken run of good visits in The second handle. */
  quietSince?: number;
  /** Units of the gift from home still on the road because the stores were full. */
  grainWaiting?: number;
  goals: Record<string, Goal['state']>;
  /** Coins that are left to pay, and does the lender still get the taxes of his street? */
  loan: { left: number; holdsStreet: boolean } | null;
  /** The month since the start in which it is over. */
  ends: number;
  /** First tick with all main goals in hand, for a story that can be counted early. */
  readySince?: number;
  /** Moments that were told and letters that were answered, with their month. */
  told: Record<string, number>;
  /** "offer/pay": this answer was given to that letter. */
  answers: string[];
  /** The letter that is open. The clock waits while it is. */
  letter: string | null;
  /** Units of food that left the town. */
  sent: Stock;
  /** Units that left by boat, by the year in which they left. Nothing before the first boat. */
  byBoat?: Record<string, Stock>;
  /** Months in which a family had no food. */
  hungryMonths: number;
  /** Families who were invited, and who wait for an empty plot. */
  coming: number;
  state: 'open' | 'won' | 'lost';
  // ---------- only in a saga ----------
  /** Good months of a goal that has to last. */
  held?: Record<string, number>;
  /** The month of the turn, and the goals that became easier on that day. */
  turned?: { month: number; easier: string[] };
  /** The count was missed once, and comes again after a year. */
  missed?: true;
  /** The debt ended it before its last day. */
  broke?: true;
  /** Units that went home by raft, and the month of the last one. They are in no store here. */
  sentHome?: Stock;
  raft?: number;
  /** Units that stand ready for who leaves. They are in no store, and nobody eats or sells them. */
  aside?: Stock;
  /** This town has already shown its last page. */
  reported?: true;
  /** The numbers at the end. */
  result: Record<string, number> | null;
}

/** What a fire left. It keeps its ground and its id, and costs nothing. "floors" are the people in the tents beside it. */
export interface Ruin extends Pick<Bld, 'id' | 'kind' | 'x' | 'y' | 'floors' | 'q' | 'orders' | 'family'> {
  lost: Stock;
  /** The month since the start of the town in which the roof came down. */
  month: number;
}
/** People of a burnt house without a ruin: its id, their floors, and the month in which it was cleared. */
export interface Homeless {
  id: number;
  family?: number;
  floors: number;
  month: number;
}

/** The same goods twice, even if a few units of the first order were forgiven. */
export interface WinterDeal extends Pick<TownOrder, 'partner' | 'good' | 'units'> {
  firstDue: number;
  /** Grain actually unloaded for the first and second winter, in units. */
  received: [number, number];
}

/** One order a year, with a date. The player may refuse it without harm. */
export interface TownOrder {
  /** Which partner of the map asks. */
  partner: Partner;
  good: Good;
  units: number;
  sent: number;
  /** The month since the start in which it ends. */
  due: number;
  /** Months that boats before the coast took from it. It ends so much later. */
  more?: number;
  state: 'asked' | 'taken' | 'refused' | 'done' | 'late';
  /** Coins that came off so far, for loads that the town had bought: see resale.ts. */
  less?: number;
  /** A smaller pledge pays the ordinary price. */
  smaller?: true;
  /** The order of last year was done, so in this year he buys more of that good. */
  thanks?: { partner: Partner; good: Good };
  /** On the receipt: he was let down. */
  letDown?: true;
}

/** The three who speak for the town, and the works that they ask for. See data/council.ts. */
export type CouncilMember = 'petronius' | 'herennia' | 'avillius';
export type CouncilWork =
  | ('food' | 'temple' | 'baths' | 'fountain' | 'watch' | 'garden' | 'square' | 'statue' | 'bridge')
  // The great works of a bigger town. "pipe" is the stage of an aqueduct that asks who drinks first.
  | ('marketHall' | 'aqueduct' | 'pipe' | 'largeBaths' | 'theatre');
export interface CouncilAsk {
  member: CouncilMember;
  work: CouncilWork;
  /** The first tile of a building, a corner of a garden, or a bank. */
  place: number;
  /** The other corner, or the other bank. */
  to?: number;
  /** Which garden, which square or which bridge. */
  form?: string;
  /** How many works of this kind already have the name of this member. Each time the words are other ones. */
  nth: number;
  /** Stages of the great work that were finished when they asked. */
  stage?: number;
  /** The building, if this is one more stage of a great work that stands already. */
  bld?: number;
}
export interface Council {
  /** The month since the start in which they first sat together. */
  since: number;
  /** The last year, counted from "since", in which they asked for something. -1 = never. */
  met: number;
  asks: CouncilAsk[];
  state: 'quiet' | 'asked' | 'taken' | 'refused' | 'done';
  /** Which of the asks the player took. */
  chosen: number;
  /** The first free id on the day of the question. What the player built after it can be the answer. */
  from: number;
  /** What was built for the ask that he took: ids of a building, a crossing or pieces. */
  made: number[];
  /** What the player did the last time that this member asked. "other" got it instead. */
  memory: Partial<Record<CouncilMember, CouncilMemory>>;
  /** Works with the name of a member on their stone. */
  stones: CouncilStone[];
  /** What each of them asked for in the last years, so that nobody comes back with the same wish too soon. */
  asked?: { member: CouncilMember; work: CouncilWork; month: number }[];
  /** Stages of great works that are still built while the council speaks about something else. */
  building?: { ask: CouncilAsk; made: number[] }[];
}
export interface WaitingStreet {
  month: number;
  place: number;
  /** The named door and the other plots that stood to gain when the mayor chose. */
  family: number;
  home: number;
  quality: number;
  doors: { id: number; from: BeautyWord }[];
}
export interface CouncilMemory {
  month: number;
  /** What the member asked for. */
  work: CouncilWork;
  got: 'done' | 'refused' | 'passed';
  other?: CouncilMember;
}
export interface CouncilStone {
  member: CouncilMember;
  work: CouncilWork;
  ids: number[];
  month: number;
}
export interface AnnalYear {
  year: number;
  people: number;
  coins: number;
  /** Units sold in that year. */
  sold: number;
  /** What was special in this year: the id of a line in the texts. */
  line: string;
  /** The last show of that year, for the line about the theatre: its words must stay as they were. */
  show?: { kind: Show; people: number; district?: string };
  household?: { family: number; from: number; to: number | 'left' | 'tents' };
}

/** What somebody asks of the town for a while: data/favours.ts. */
export type FavourId = 'table' | 'winter' | 'doors' | 'kilns';
/** "gone": what it was about stands there no more. Nobody blames the town. */
export type FavourOutcome = 'done' | 'missed' | 'refused' | 'gone';
export interface Favour {
  id: FavourId;
  state: 'asked' | 'taken';
  /** Months since the start: when he asked, and the first one in which it is over. */
  asked: number;
  due: number;
  wants: number;
  /** Months that counted already, where they are counted. */
  got?: number;
  /** Months that boats before the coast took from it. They are in "due" already. */
  more?: number;
  /** The tick at which they last kept our fishers on the bank, as long as no month was counted for it. */
  lost?: number;
  /** The shop that it is about. */
  bld?: number;
}
export interface FavourBook {
  now?: Favour;
  past: { id: FavourId; month: number; outcome: FavourOutcome }[];
}

export type WarSetting = 'peace' | 'raids' | 'wars';
/** What the town says to those who are on their way. */
export type RaidAnswer = 'talk' | 'pay' | 'go' | 'shut' | 'sail' | 'give';
/** A part of the wall: a stretch of at most eight tiles, a gate over three of them, or a tower on four. */
export interface Wall {
  id: number;
  kind: WallPart;
  /** A gate has its street on the second one. */
  tiles: number[];
  /** Ticks of work, with all hands. 0 = ready. */
  ticksLeft: number;
  staffed: boolean;
  /** The loads for this work have come. */
  got?: true;
  /** Tiles where a piece was broken out. With ticks left somebody mends them. */
  broken?: number[];
  /** The gate of a fence. */
  low?: true;
}
/** One man of a band. He sleeps in this home, and leaves this work. */
export interface Man {
  home: number;
  /** Numbers of his two names: see data/text/war.ts. */
  first: number;
  family: number;
  trade: Kind;
}
export interface Band {
  id: number;
  unit: OurUnit;
  /** Which sign is on its shields. */
  sign: number;
  men: Man[];
  /** Pieces that these men hold. */
  arms: Partial<Record<Piece, number>>;
  /** Half months on the drill field. */
  drill: number;
  /** Steps that it learned, one in each fight. */
  skill: number;
  /** The men are out of their workshops. */
  called?: true;
  /** They serve on the ships, and do not stand in a field. */
  aboard?: true;
}
export interface Raid {
  who: Enemy;
  seed: number;
  /** Months since the start: the first word of it, and the day itself. */
  told: number;
  due: number;
  men: number;
  /** The id of the building that they come for. */
  aim: number;
  answer?: RaidAnswer;
  /** What they bring against a wall. Known with their number. */
  brings?: Engine[];
  /** Somebody saw them from the signal tower, so the number is known since the smoke. */
  seen?: true;
  /** The middle of the ground on which the player wants to meet them. Only with a signal tower. */
  field?: number;
  /** They come by water to a town that had a quay or a port. */
  quay?: true;
  /** The gates are shut, and they sit before them until this tick. */
  waits?: number;
}
/** How a raid ended. "ours" and "theirs" are there only after a fight. */
export interface PastRaid {
  who: Enemy;
  month: number;
  men: number;
  /** "passed": they saw the wall and never came. */
  how: RaidAnswer | 'won' | 'lost' | 'left' | 'home' | 'passed';
  ours?: { called: number; hurt: number; died: number };
  /** "came": with those at the engines. Older saves do not have it. */
  theirs?: { came?: number; fell: number; died: number };
  loads?: number;
  /** What those loads would have brought at the gate. */
  worth?: number;
  coins?: number;
  /** Spears of ours held the field. */
  spears?: true;
  /** It was on the water. */
  sea?: true;
  /** The player has not read it yet. */
  isNew?: true;
}
/** How a quarrel ended. */
export type QuarrelEnd = 'peace' | 'won' | 'lost' | 'tired';
/** A people that comes back until something is settled. Only in the setting Wars. */
export interface Quarrel {
  who: Enemy;
  since: number;
  /** How often they came, how often we held the field, and how often they took what they wanted. */
  visits: number;
  won: number;
  lost: number;
  /** How many they were the last time. */
  men?: number;
}
/** One name on the stone. "pension": what the town answered about his home. Without it nobody answered yet. */
/** One name on the stone. "moved": another family lives on that plot now, so the town owes that door nothing. */
export type Fallen = Man & { month: number; pension?: boolean; moved?: true };
export interface WarBook {
  setting: WarSetting;
  /** From the next first of January on. */
  next?: WarSetting;
  /** The month since which this setting holds. */
  since: number;
  coming?: Raid;
  bands: Band[];
  /** Pieces in the armoury that no man holds. */
  pieces: Record<Piece, number>;
  /** Who lies at home, until this month. */
  hurt: { home: number; until: number }[];
  /** Who died, with the month of it. His name stays on the stone when his home is gone. */
  stone: Fallen[];
  past: PastRaid[];
  /** How often the town paid. */
  paid: number;
  quarrel?: Quarrel;
  settled?: { who: Enemy; month: number; how: QuarrelEnd }[];
  /** Nobody comes before this month. */
  rests?: number;
  /** They sit at the bridge until this month, and take a part of the trade. */
  toll?: { who: Enemy; until: number };
  /** Until this month the herds of the valleys come over our grass each autumn, and pay for it. */
  herds?: number;
  /** Bands of old soldiers who live here now. */
  veterans?: number;
  walls?: Wall[];
  /** Nobody goes through a gate now. */
  shut?: true;
  fight?: Fight;
  /** Ticks that all fights took. The calendar stood still in them, and the black box counts them. */
  steps: number;
  /** Somebody may come over the water too. A book from before the ships of war does not have it. */
  sea?: true;
}
/** A hull that floats. The first two boats of a landing are not among them: they came with it. */
export interface Ship {
  id: number;
  kind: HullKind;
  /** The month since the start in which she was launched, or was made sound again. */
  since: number;
  /** The landing, the quay or the port where she lies. */
  home: number;
  /** She may sail in the month of the storms too. */
  october?: true;
  /** The wind took her sail. */
  torn?: true;
  /** A ship of war that was beaten: the yard mends her in any month. */
  hit?: true;
  /** A ship of war on guard: she is rowed from April to October. Without it she lies dry until a day comes, and costs no pay. */
  guard?: true;
  /** Her people are on board: settled when the hands of the town are shared, see whoSails(). */
  crewed?: true;
}

export interface GodBook {
  /** Hundredths of a unit that a gift has not made whole yet, for each good. */
  rest: Partial<Record<Good, number>>;
  /** The favour after an offering, if it lasts. Months since the start; "until" is the first one without it. "used": it gave
   * something, so nobody can take the offering back. */
  favour?: { god: God; since: number; until: number; used?: true };
  /** The last offering, to any god. */
  last?: { god: God; month: number };
}

/** What money comes in for, and what it goes out for. */
export type CoinKind =
  | 'taxes'
  | 'sold'
  | 'gold'
  | 'rewards'
  | 'wages'
  | 'upkeep'
  | 'building'
  | 'works'
  | 'bought'
  | 'raids'
  | 'silver'
  | 'debt'
  | 'interest'
  | 'forgiven';

/** The switches in the ledger. */
export interface Policy {
  /** Who goes to the fields in June and July: potters help, or the workshops go on. */
  harvest: 'help' | 'work';
  /** The merchant sells grain when there is food for fewer months than this. 0 = never. */
  buyBelow: number;
  /** Loads of pottery that the merchant must leave in the stores. */
  keepPottery: number;
}

export interface Story {
  /** Its number: see EPISODES in src/data/episodes. */
  episode: number;
  /** The opening card that is open, or -1 when all are read. The clock waits while a card is open. */
  card: number;
  /** The guide step, by its id. */
  step: string;
  /** Ids of events and hints that already happened, so that nothing happens twice. */
  seen: string[];
  /** Ids of deeds, in the order in which they were done. */
  deeds: string[];
  goals: Record<string, 'open' | 'done' | 'lost'>;
  /** Units of pottery that left through the gate in this episode. */
  delivered: number;
  /** The debt to the old master. "due" is a month since the start of the town. */
  debt: { coins: number; due: number } | null;
  /** The big order from Pisae. */
  order: { units: number; sent: number; due: number } | null;
  /** The first firing of the town cracked. */
  cracked: boolean;
  /** Months since the start of the town at which this episode began. */
  began: number;
  ended: boolean;
  /** Too deep in debt. The panels stop the clock and offer the save of 1 January. */
  ruined: boolean;
  /** The numbers at the moment when the episode ended. */
  result: Record<string, number> | null;
  /** The player asked for every tool of the episode at once. */
  allTools: boolean;
  /** Tools that the guide has opened, and the tick of the last one. */
  tools: ToolName[];
  toolTick: number;
  /** Notices that wait for their turn, and those on the wall, the newest last. */
  queue: Notice[];
  wall: Notice[];
  /** Hints given in this episode. */
  hints: number;
  /** The best that the town was so far, and since when. It decides when a hint helps. */
  progress: { best: number; tick: number };
  /** Episode 1: the street that the road builder paves, and the tiles that still wait. Only if the player asked for it. */
  paving?: { way: PavingWay; tiles: number[] };
}
/** Which street the free offer of episode 1 paves. */
export type PavingWay = 'gate' | 'homes';
/** Something free beside the task. The player may leave it. */
export interface GuideGift {
  say: string;
  ways: PavingWay[];
}

/** One sentence that the sign writer paints on the wall. */
export interface Notice {
  key: string;
  /** Important ones and deeds are never lost. News and hints go when their moment has passed. */
  kind: 'important' | 'deed' | 'hint' | 'news';
  text: string;
  /** When it joined the queue; on the wall: when it was painted. */
  tick: number;
  /** "Show me" points at this tile. */
  place?: number;
}

export interface Sight {
  name: string;
  tile: number;
}
export interface Spring {
  tile: number;
  /** Units of water that a finished aqueduct brings from here. */
  water: number;
}
/** Tiles are numbered row by row: tile = y * size + x. */
export type Land = 'north';
export interface MapDef {
  key: string;
  /** Rock in the land that is not drawn in rockFields.ts: only small maps of the tests. */
  rockFields?: RockField[];
  name: string;
  /** Where the map lies, if that is not Italy: this chooses its homes, people, trees and the colours of its ground, and no rule. */
  land?: Land;
  /** Its kinds of weather, as in WEATHER_YEARS in src/data/weather.ts, where every map of Italy has them. */
  weather?: (typeof WEATHER_YEARS)[string];
  /** Tiles along one side. */
  size: number;
  /** Level of each tile, from 0 on. The picture is made for up to 8. */
  height: Uint8Array;
  /** See TERRAIN in src/data/terrain.ts. */
  terrain: Uint8Array;
  gate: number;
  /** Street tiles that are there from the start. */
  start: number[];
  tower: { x: number; y: number };
  /** How far the water tower reaches, in tiles. */
  waterReach: number;
  waterSupply: number;
  /** How you can play here. A new town takes the first one if nobody says more. */
  modes: Mode[];
  /** Buildings that stand there from the start. You cannot remove them. */
  fixed: { kind: Kind; x: number; y: number }[];
  /** Tiles that the story and "Show me" point at. */
  places: Partial<Record<PlaceName, number>>;
  /** Free play: more places with a name. */
  sights?: Record<string, Sight>;
  /** For each tile a number of TREE in src/data/terrain.ts, 0 = no tree. Without this all trees are oaks. */
  trees?: Uint8Array;
  /** The bed of the water channel. The first tile lies beside the spring, the last beside the tower. */
  channel?: number[];
  /** Free play: where an aqueduct may begin. Dry land beside a spring or the top of a brook. Water goes only to land that is
   * not higher. Their names stand in "sights". Without this there is one, at the start of the old channel. */
  springs?: Spring[];
  /** The upper left tile of good places for a quay. A barge reaches the edge of the map from each. */
  quays?: number[];
  /** Free play: who trades with a town here, in the order of the trade page. Without this Pisae and Cortona. */
  partners?: Partner[];
  /** So many people in Comfortable homes win a test map. */
  comfortGoal: number;
}

/** What just happened, for the picture. Not saved. */
export type News = {
  what:
    | 'up'
    | 'down'
    | 'floor'
    | 'move'
    | 'coin'
    | 'built'
    | 'settled'
    | 'crack'
    | 'stage'
    | 'deed'
    | 'notice'
    | 'goal'
    | 'feast' // people gather at the open temple, "id" is the temple
    | 'end'
    /** A letter of a scenario came. */
    | 'letter';
  /** The building it is about, or 0. */
  id: number;
  /** The id of the deed, notice or goal. */
  key?: string;
};

/** "view" is where the camera looks while the opening card is read. Without it a town opens at the gate. */
export type PlaceName =
  'gate' | 'family' | 'clay' | 'wood' | 'ford' | 'fields' | 'spring' | 'placeA' | 'view';

/** How a town begins. */
export interface TownStart {
  month: number;
  /** Years before our era are negative: 30 BCE is -30. 1 CE is 0, and 4 CE is 3. */
  year: number;
  /** Episode 1 and free play begin with these coins and loads of grain. Episode 2 fills the town up to them. */
  coins: number;
  grainLoads: number;
  /** Wells give less from June to August. */
  dry: boolean;
}
export interface EpisodeStart extends TownStart {
  merchant: { potteryPrice: number; potteryLoads: number; grainPrice: number; grainLoads: number };
  policy: Policy;
}

// ---------- what the picture and the panels ask ----------
export type WallTool = 'townFence' | 'townWall' | 'townGate' | 'townTower';
export type ToolName = Kind | WallTool | 'street' | 'round' | 'remove' | 'ditch' | 'fieldTrough' | BeautyTool;
export interface Goal {
  id: string;
  main: boolean;
  text: string;
  now: number;
  of: number;
  /** What the count on 1 December will find if nothing changes. From August to November, for the food. Null = nobody has
   * worked it out yet: see lastForecast() in farms.ts. */
  expected?: number | null;
  state: 'open' | 'done' | 'lost';
  /** "of" is the most that is allowed, and not what is wanted. */
  atMost?: boolean;
  /** The turn of an episode took it away. The list shows it for one month more. */
  gone?: true;
  /** What it misses now, or its day. */
  note?: string;
  /** Its last day, if that is not the day of the count. */
  day?: string;
  /** "now" and "of" are good months, and this is how it stands today. */
  held?: { now: number; of: number };
}
/** "field" is the brush: he sows more around a farmhouse. */
export type GuideTool = ToolName | 'field';
export interface GuideStep {
  id: string;
  say: string;
  task: string;
  tool?: GuideTool;
  /** "Show me" points at this tile. */
  place?: number;
  done: boolean;
  /** The player may ask for the count of December now. */
  counts?: boolean;
  /** Free play: what this land offers. The player chooses one. */
  /** "end" is the last tile of the street that such a place still needs: it lies beside the building, and not under it. */
  offers?: { tool: ToolName; place: number; needsStreet?: boolean; end?: number }[];
  /** Free play: the good whose row in the ledger the task is about. */
  good?: Good;
  gift?: GuideGift;
}
export interface Forecast {
  /** Loads of grain from this harvest. */
  grain: number;
  /** Months of food on 1 December. */
  months: number;
  /** Loads of the big order that reach Pisae in time. */
  pisae: number;
}

/** One good in a store or a granary, for its panel. All but the order is in units. */
export interface StoreRow {
  good: Good;
  order: StoreOrder;
  stock: number;
  /** On its way to this place. */
  coming: number;
  /** Promised to carts that will take it away. */
  promised: number;
  /** What still finds a place here. */
  room: number;
}
/** One line of the trade page. Units, but the price is for a load. */
export interface TradeRow {
  partner: Partner;
  good: Good;
  /** What the town can do with this partner: sell this good, or buy it. */
  way: 'sell' | 'buy';
  order: TradeOrder;
  price: number;
  /** So many units go next that the town bought. "less": coins that come off the price for the next load. */
  resold?: { units: number; less: number };
  /** "8 of 24 this year". */
  done: number;
  most: number;
  /** In all open stores that a street joins to the gate. */
  stock: number;
  /** What homes, shops and running works need. It is never sold. */
  kept: number;
  /** Why nothing moves, in words. Empty if the order is none or all is well. */
  why: string;
  /** The order waits for so many coins a load. */
  waitsFor?: number;
  /** His next cart does not come, or he buys this good elsewhere: see events.ts. */
  isShut?: true;
}
/** One group of workers, for its panel. */
export interface StaffRow {
  group: StaffGroup;
  jobs: number;
  filled: number;
}
/** A building that shares land with another one, or loses some of it. */
export interface LandShare {
  id: number;
  /** Trees, tiles of meadow or tiles with fish. */
  tiles: number;
  /** Units a year that it gives less then. 0 = it loses nothing. */
  loses: number;
}
/** What a building at this place would give, before you build it. */
export interface PlaceYield {
  good: Good;
  /** Units a year with all workers. */
  units: number;
  /** Units until the end of the season that goes on now, if that is less: it began without this building. */
  first?: number;
  /** Buildings that would share the same land or fish. */
  shares: LandShare[];
  /** The nearest place that keeps this good. */
  store?: { id: number; steps: number };
}
/** The animals of a building, for the picture. */
export interface Herd {
  animals: number;
  /** Where they walk. */
  tiles: number[];
}

// ---------- news from other towns ----------
/** One event, the last time that it could happen. */
export interface TownEvent {
  /** The year, or for what follows from something else the month of that. It is drawn once for each. */
  cycle: number;
  /** "waits": it was drawn for the month "at", and may come until "until". "said": the town knows. "over" and "skipped" are
   * the end. */
  state: 'waits' | 'said' | 'over' | 'skipped';
  at: number;
  until: number;
  partner?: Partner;
  good?: Good;
  /** The good that we sent him, when this is his answer to that. */
  about?: Good;
  /** The building that a visitor comes to. */
  bld?: number;
  /** The tick on which a visitor came with a barge, or on which the neighbours were called. */
  tick?: number;
  /** The tick on which the wolf entered through the gate. */
  arrivalTick?: number;
  /** The month in which the town took up an offer, and the units that this has saved. */
  taken?: number;
  saved?: number;
  outcome?: Outcome;
}
export interface NewsBook {
  /** The month of the last question from outside. */
  asked?: number;
  /** The tick of the last council question in a town with visits. */
  councilAskedAt?: number;
  events: Partial<Record<EventKey, TownEvent>>;
}

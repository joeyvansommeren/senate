// The shape of a scenario after its plain file was read: see read.ts, and docs/guide/write-a-story.md for writers. It is
// a town with the rules of free play, and beside it goals, a loan, letters with a choice, and an end.
import type { Good, Partner, PlaceName, Stock, ToolName } from '../../sim/types';
import type { CountName } from '../counts';
import type { GoalDef, PlayDef, SceneMeasure } from '../episodes/script';
import type { Cases, EpisodeDef } from '../sagas/form';
import type { SUPPER_COUNTS } from '../supper';
import type { PartnerDef } from '../trade';

/** What only a scenario counts. See src/sim/scenario.ts. */
export type BookMeasure =
  | import('../episodes/five').PoetMeasure
  | (typeof SUPPER_COUNTS)[keyof typeof SUPPER_COUNTS]
  | 'shortWalks'
  | 'comfortableHomes'
  | 'coins'
  /** Coins of the loan that are paid or struck off, and what is left. */
  | 'paid'
  | 'debt'
  /** Loads of food that left the town, and how much of it was not grain. */
  | 'sent'
  | 'sold'
  | 'sentOther'
  /** Homes with people in the street of the lender, and 1 as long as it is his. */
  | 'streetHomes'
  | 'streetHeld'
  /** Months in which a family here had no food. */
  | 'hungryMonths'
  | 'invited'
  /** Loads that left by boat in one season, the best one so far: of pottery, of all goods, and of anything but pottery. */
  | 'potteryByBoat'
  | 'byBoat'
  | 'otherByBoat'
  | 'fishSent'
  | 'washed'
  | 'bags'
  | 'woolPaid'
  | 'backing'
  | 'struck'
  | 'shows'
  | 'audience'
  | 'cartRoad'
  | 'islandHomes'
  | 'pavedHomes'
  | 'vines'
  | 'oliveTrees'
  | 'lampHomes'
  | 'wineStored'
  | 'oilStored'
  | 'dryGrain'
  | 'dryGranaries'
  | 'lowDoors'
  | 'handsShort'
  | 'floodsPast'
  /** Buildings that stand, or are being built. */
  | 'clayPits'
  | 'foresters'
  | 'quays'
  | 'housePlots';
/** Only in an episode of a saga: loads that were set aside, of one good, of any food, or of all. */
export type AsideMeasure = `aside:${Good | 'food' | 'all'}`;
/** Only in a saga: loads that went home by raft. */
export type HomeMeasure = `home:${Good | 'all'}`;
export type ScenarioMeasure = SceneMeasure | BookMeasure | CountName | AsideMeasure | HomeMeasure;

/** All of it must be true. Months count from the first day. */
export interface When {
  /** Not before this month, and not after that one. */
  from?: number;
  /** Who kept the river yard in The mark. No saved answer gives 'unknown'. */
  river?: 'his' | 'both' | 'ours' | 'unknown';
  until?: number;
  least?: Partial<Record<ScenarioMeasure, number>>;
  most?: Partial<Record<ScenarioMeasure, number>>;
  /** So many months after that letter was answered, or that moment was told. */
  after?: { moment: string; months: number };
  /** "offer/pay": this answer was given to that letter. */
  chosen?: string[];
  notChosen?: string[];
  /** Only in a saga: this goal is done, or its day has passed without it. */
  goalDone?: string;
  goalLost?: string;
}

/** What an answer changes. A number below zero takes away. */
export interface Does {
  coins?: number;
  /** Below zero: struck off the loan without coins. */
  debt?: number;
  /** Loads of grain that come into the granaries, or of any food that leaves them. What leaves counts as sent. */
  food?: number;
  /** So many families move into empty plots. In a saga a minus sends so many away. */
  families?: number;
  /** The street of the lender belongs to the town again. */
  freesStreet?: boolean;
  /** A letter names the new owner of the loan. */
  lender?: string;
  /** The last month of the scenario from now on, if it is earlier than the present one. */
  ends?: number;
  /** Only in a saga: loads of any good. A minus takes them from the stores. */
  goods?: Stock;
  /** Only in a saga: so many fishing boats, one for each landing. Until there is a landing they wait. */
  boat?: number;
}

/** Does the player give something away with this answer? */
export const takesSomething = ({ coins = 0, food = 0, families = 0, goods = {} }: Does) =>
  coins < 0 || food < 0 || families < 0 || Object.values(goods).some((loads) => loads < 0);

export interface ChoiceDef {
  id: string;
  button: string;
  does: Does;
  /** What the sign writer says about it afterwards. */
  tells?: string;
}
/** Something that happens once: the sign writer paints a line, or a person writes a letter and may want an answer. */
export interface MomentDef {
  id: string;
  when: When;
  /** The person who speaks. Without one the sign writer paints it on the wall. */
  from?: string;
  says: string;
  /** Only in a saga: what it says depends on the town. */
  cases?: Cases;
  /** Only in a saga: it happened in history and keeps its day when the saga is late. Who begins after that day hears these words. */
  oldNews?: string;
  /** Its date belongs to the calendar of that earlier episode, for example a second bill. */
  yearOf?: number;
  /** A letter from the previous town. Without its count, the ordinary words and gift stand. */
  carried?: { temple: string; counted: string; says: string; food: number };
  choices: ChoiceDef[];
  /** The same letter comes again after so many months, until the first answer is given. */
  again?: number;
  does: Does;
  /** Only in a saga: it is remembered like an answer, "himilco/came". */
  remember?: string;
}

export interface PersonDef {
  name: string;
  /** In a few words. */
  who: string;
  /** Which of the faces in src/ui/faces.ts. */
  face: string;
  /** Only in a saga, as the rules count the years. A text says "{marcusAge}", and it grows with him. */
  born?: number;
}

export interface LoanDef {
  /** The person who lent it. */
  from: string;
  coins: number;
  /** One payment. */
  part: number;
  /** Homes that stand here pay their taxes to the lender: left, top, right, bottom. */
  street?: [number, number, number, number];
  /** Coins for which he sells the street before the end. They are no part of the loan. */
  streetCosts?: number;
  /** He gives it back when so many coins of the loan are paid. */
  streetBackAt?: number;
}

export interface ScenarioGoal extends GoalDef<string, ScenarioMeasure> {
  text: string;
  /** Instead of a measure: this answer was given. */
  chosen?: string;
  /** It is kept as long as the measure is not higher than "of", and lost at once when it is. */
  atMost?: boolean;
  // ---------- only in a saga ----------
  /** One of these answers is enough. "chosen" is the first of them. */
  anyOf?: string[];
  /** Done once is done. Without it a main goal has to be true on the last day. */
  once?: true;
  /** It must be so on the first day of this many months. */
  months?: number;
  /** Several things under one goal: "measure" is the first of them, and "of" is the sum. */
  parts?: { measure: ScenarioMeasure; of: number }[];
  /** The last month for it, if that is before the end. */
  before?: number;
  /** Or this is true: then it is done without anything else. */
  or?: When;
  /** A smaller wish for who had already done something when the turn came. */
  easier?: { when: When; measure: ScenarioMeasure; of: number; parts?: ScenarioGoal['parts'] };
}

export interface GuideDef {
  say: string;
  task: string;
  until: When;
  tool?: ToolName;
  place?: PlaceName;
}

/** One line of the town that is there on the first day, as it stands in the file. */
export type TownLine = string;
export const FEATURES = ['gold', 'stone', 'theatre', 'vines', 'coin', 'beer', 'flood'] as const;
export type ScenarioFeature = (typeof FEATURES)[number];

export interface ScenarioDef extends PlayDef {
  mode: 'freePlay';
  /** An episode on another map. The number names the episode that came before it. */
  after?: number;
  /** One line for the list on the title. */
  line: string;
  /** How long it takes, at the normal speed with some time to think. */
  minutes: [number, number];
  /** Months from the first day to the last one. */
  months: number;
  /** Loads that lie in the town on the first day. */
  stock: Stock;
  town: TownLine[];
  /** Only the stories that ask for them use the newer workshops. */
  features?: ScenarioFeature[];
  /** A particular street tile a cart must be able to reach from the gate. */
  cartTo?: number;
  people: Record<string, PersonDef>;
  loan?: LoanDef;
  /** What partners buy and sell here, if it is not as in free play. */
  partners?: Partial<Record<Partner, Partial<Pick<PartnerDef, 'buys' | 'sells' | 'onlyBoat'>>>>;
  /** Loads a year that the town may sell, whatever its size. */
  exports?: number;
  /** Coins for a load of these, if it is not as in free play. */
  pays?: Stock;
  /** Nothing burns here: the story has trouble enough, and no watch has to be paid. */
  fire?: false;
  goals: ScenarioGoal[];
  /** Reaching a goal does not end the story by itself. */
  countsLast?: true;
  /** After this many full months with every main goal met, the player may ask for the count. */
  earlyCount?: number;
  guide: GuideDef[];
  moments: MomentDef[];
  won: {
    title: string;
    say: string;
    /** What this player did: the first line whose condition is true. */
    you: { when: When; say: string }[];
    thanks: { who: string; line: string; cases?: Cases };
  };
  lost: { title: string; say: string };
  /** What an episode of a saga has more. */
  episode?: EpisodeDef;
}

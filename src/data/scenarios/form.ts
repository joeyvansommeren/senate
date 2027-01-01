// The shape of a scenario after its plain file was read: see read.ts, and docs/guide/write-a-story.md for writers. It is
// a town with the rules of free play, and beside it goals, a loan, letters with a choice, and an end.
import type { Partner, PlaceName, Stock, ToolName } from '../../sim/types';
import type { GoalDef, PlayDef, SceneMeasure } from '../episodes/script';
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
export type ScenarioMeasure = SceneMeasure | BookMeasure;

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
}

/** What an answer changes. A number below zero takes away. */
export interface Does {
  coins?: number;
  /** Below zero: struck off the loan without coins. */
  debt?: number;
  /** Loads of grain that come into the granaries, or of any food that leaves them. What leaves counts as sent. */
  food?: number;
  /** So many families move into empty plots. */
  families?: number;
  /** The street of the lender belongs to the town again. */
  freesStreet?: boolean;
  /** A letter names the new owner of the loan. */
  lender?: string;
  /** The last month of the scenario from now on, if it is earlier than the present one. */
  ends?: number;
}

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
  /** A letter from the previous town. Without its count, the ordinary words and gift stand. */
  carried?: { temple: string; counted: string; says: string; food: number };
  choices: ChoiceDef[];
  /** The same letter comes again after so many months, until the first answer is given. */
  again?: number;
  does: Does;
}

export interface PersonDef {
  name: string;
  /** In a few words. */
  who: string;
  /** Which of the faces in src/ui/faces.ts. */
  face: string;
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
    thanks: { who: string; line: string };
  };
  lost: { title: string; say: string };
}

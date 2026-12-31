// The shape of everything that is played with a beginning and an end: the episodes of the story and the scenarios. A
// definition says what happens and when. src/sim/story looks at the town to see if it is true. So a new episode or
// scenario is one more definition, and the rules never ask for its number.
import type { EpisodeStart, Kind, Mode, Notice, PlaceName, ToolName, TownStart } from '../../sim/types';
import type { END_NUMBERS, EVENT_LINES, GoalId, StepId, StepWords } from '../text/story';

/** What can be counted in every town. See src/sim/measures.ts. */
export type SceneMeasure =
  | 'people'
  | 'plainPeople'
  | 'decentHomes'
  | 'settledHomes'
  | 'foodMonths'
  | 'templeStages'
  | 'templeOpen'
  | 'kilns';
/** What the book of the story knows besides. */
export type StoryMeasure = 'potteryLoads' | 'orderLoads' | 'debtPaid';
export type Measure = SceneMeasure | StoryMeasure;

export interface StepDef<Id extends string = string> {
  id: Id;
  /** "Take it" puts this in the hand. It opens as soon as the step does. */
  tool?: ToolName;
  /** Tools that open one by one from this step on. */
  extras?: ToolName[];
  /** "Show me" points at this place, or at the first building of this kind. */
  place?: PlaceName | Kind;
}

export interface EventDef<Id extends string = string> {
  id: Id;
  kind: Notice['kind'];
  /** Only in this month of the calendar, 1 to 12. */
  month?: number;
  /** Only in this year of the episode. The first year ends on 31 December. */
  year?: number;
  /** Comes back every year. */
  yearly?: boolean;
}

export interface GoalDef<Id extends string = string, M extends string = Measure> {
  id: Id;
  /** All main goals together end the episode. */
  main: boolean;
  measure: M;
  of: number;
  /** Coins as thanks, besides the price of the plates. */
  reward?: number;
  /** It is lost on the day on which this is due. */
  until?: 'debt' | 'order';
  /** Stands in the list only when the order has come. It is no lamp on the plate. */
  asked?: boolean;
}

/** What an episode and a scenario have in common. */
export interface PlayDef {
  /** The name in lists and addresses. It never changes. */
  id: string;
  name: string;
  /** The key of the map. */
  map: string;
  /** The rules of the town: see src/data/modes.ts. */
  mode: Mode;
  start: TownStart;
  /** Who you are, what happens, what to do first. */
  cards: string[];
}

/** Something that holds the town back as long as the measure is lower. */
export interface HoldDef {
  hint: 'plots' | 'kiln' | 'temple' | 'farm';
  measure: Measure;
  of: number;
  /** Only while the town lives on credit. */
  onCredit?: boolean;
}

export interface EpisodeDef extends PlayDef {
  /** In saves. */
  number: number;
  start: EpisodeStart;
  /** It goes on in the town of this episode. Without it the town is new. */
  after?: number;
  goals: GoalDef<GoalId>[];
  events: EventDef<keyof typeof EVENT_LINES>[];
  steps: StepDef<StepId>[];
  /** Steps that count as done. The guide comes back to one when its building is gone. */
  done: readonly StepId[];
  /** Open from the first minute, with all tools of the episode before. */
  firstTools: ToolName[];
  /** Opens when a measure is above zero, wherever the guide is. */
  soon?: { tool: ToolName; measure: Measure };
  /** Works that wait for a later episode. */
  closed: readonly Kind[];
  /** Coins and months until they are due. */
  debt?: { coins: number; months: number };
  /** Loads and months until they are due. */
  order?: { loads: number; months: number };
  /** It ends only on the day of the count in this month, else as soon as the main goals are done. The food for that day is
   * wanted from the month of the harvest on. */
  counts?: { month: number; harvest: number; foodMonths: number };
  /** The first firing cracks. */
  cracks: boolean;
  /** A road builder offers one free street. */
  hasGift: boolean;
  /** The town grows its food on own fields. */
  hasFields: boolean;
  /** The picture of the family house, before its deeds: see familyStage(). */
  house: 1 | 3;
  /** The house of the family becomes better at the end. */
  improvesHouse: boolean;
  /** The best quality of homes that a hint speaks of. */
  bestHomes: number;
  /** After the hints that every town has, the most urgent first. */
  holds: HoldDef[];
  words: {
    /** The loads that Pisae still wants, and what helps. */
    plates: (help: string) => string;
    /** When it is over and the town goes on. */
    after: Pick<StepWords, 'say' | 'task'>;
    end: {
      title: string;
      say: string;
      /** What this player did: the first line whose goals are all done. The last one has no goals. */
      you: { done: GoalId[]; say: string }[];
      thanks: { who: string; line: string };
      next: string;
    };
  };
  /** The numbers of the report, and if less is better. */
  numbers: { id: keyof typeof END_NUMBERS; less?: boolean }[];
}

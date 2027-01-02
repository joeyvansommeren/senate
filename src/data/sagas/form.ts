// The shape of a saga after its plain files were read: see read.ts, and docs/plan/40-sagas.md. An episode is a scenario with some
// more lines. Its town is a free town with all rules, and the lines "hides" and "closed" only keep parts of it out of sight.
import type { Partner, Stock, ToolName } from '../../sim/types';
import type { PieceKind } from '../beauty';
import { GREAT_WORKS, type Great } from '../greatWorks';
import type { PersonDef, ScenarioDef, ScenarioGoal, ScenarioMeasure, When } from '../scenarios/form';

/** Tools that belong to a part of the game. A part without tools is a voice or a page: nobody hears it while it is hidden. */
export const PART_TOOLS = {
  gods: ['jupiter', 'minerva', 'venus', 'diana', 'vulcan', 'hercules', 'portunus', 'mercury', 'greatTemple'],
  domus: ['elite', 'patron'],
  taxes: ['clerks'],
  lenders: [],
  silver: ['mint'],
  port: ['port'],
  inn: ['gateInn'],
  salt: ['pans'],
  ships: ['slip'],
  iron: ['ironworks'],
  theatre: ['theatre'],
  vines: ['winePress', 'olivePress'],
  quarry: ['quarry'],
  works: ['camp', ...GREAT_WORKS.filter((kind) => kind !== 'lighthouse')],
  // The light of the coast can be the work of a whole saga, so it has a word of its own.
  lighthouse: ['lighthouse'],
  orders: [],
  council: [],
  favours: [],
  news: [],
  visits: [],
  flood: [],
  storm: [],
} as const satisfies Record<string, readonly ToolName[]>;
export type Part = keyof typeof PART_TOOLS;
export const PARTS = Object.keys(PART_TOOLS) as Part[];

/** One sentence that depends on the town. The first line whose "when" is true is the one that he reads. The last one has no "when". */
export type Cases = { when: When; say: string }[];
export interface TurnDef {
  when: When;
  /** The goals that go. Who has reached one keeps its tick. */
  gone: string[];
  new: ScenarioGoal[];
}
/** What an episode has beside a scenario. */
export interface EpisodeDef {
  saga: string;
  /** The name of its file, and the number of its place. Two roads have the same number. */
  file: string;
  number: number;
  /** One of two roads: the answer that leads here. */
  when?: When;
  /** "new": the town of the file. "home": the town that the player has. */
  town: 'new' | 'home';
  /** What the game looks at before the door to his own town opens. */
  atLeast: Partial<Record<ScenarioMeasure, number>>;
  opens: Part[];
  hides: Part[];
  /** Tools that only this episode does not have. */
  closed: ToolName[];
  /** The ground must still have a place for each of these. */
  roomFor: ToolName[];
  /** This great work stands on the first day, as far as the other town sent for it: its first stage, or a part of that. */
  stands?: Great;
  /** People that a great work asks for here. */
  asks: Partial<Record<Great, number>>;
  /** The goods of the first day are those that the episode before set aside. */
  stockAside?: true;
  /** Who stays away in these months, counted from the first day. */
  away: { partner: Partner; from: number; until: number }[];
  returns: { at: string; say: string; when?: When; puts?: PieceKind }[];
  /** Only in a town that the player leaves again: what it is called at home, and what its boat brings there each year. The first line whose
   * answer was given is true. */
  afterwards?: { name: string; sends: { when: When; goods: Stock }[] };
  /** The town as the sign writer tells it, for who has none of his own. */
  ready?: { map: string; coins: number; stock: Stock; town: string[] };
  turn?: TurnDef;
  /** When all is done and the fate of its turn is told, the player may have it counted at once. */
  mayCountEarly?: true;
  /** One sentence for who goes on after a loss. What it costs is not decided: see section 5 of the plan. */
  scar?: { says: string; cases?: Cases };
  /** Opening cards that depend on the town, by their place. */
  cards: Record<number, Cases>;
}
export type Episode = ScenarioDef & { episode: EpisodeDef };
export const isEpisode = (def: ScenarioDef): def is Episode => !!def.episode;

export interface SagaDef {
  id: string;
  name: string;
  line: string;
  minutes: [number, number];
  home: { map: string; family: string };
  page: string;
  people: Record<string, PersonDef>;
  /** The letters whose answers a later episode may ask for. */
  remembers: string[];
  warns?: string;
  /** Who pays what the town owes at the door of an episode, and what he wants for it. "{coins}" is what it then has. */
  debt?: string;
  /** How many there will be, if some are still to come. Two roads are one. */
  all: number;
  /** In the order of their numbers. */
  episodes: Episode[];
}
/** Loads that find room in one boat. */
export const ASIDE_ROOM = 16;
/** Months of food that must stay in the town when goods are set aside. */
export const ASIDE_FOOD = 2;
/** Loads that one raft takes home in a month, and loads that always stay in the town. */
export const RAFT_ROOM = 2;
export const RAFT_KEEPS: Stock = { wood: 2 };
export type AsideKind = 'food' | keyof Stock;

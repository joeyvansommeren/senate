// What a save is, from its own text: which game, which land, which episode and which beginning of it. The place where a save lies proves
// nothing: a browser may have refused the text that belongs there, and a file may come from anywhere. So everything that takes one save
// for another asks this card. It knows no rules: if the town opens is the question of loadTown().
import type { Town } from '../sim/town';

export interface SaveCard {
  /** The number of the game. Empty in saves from before the numbers. */
  game: string;
  revision: number;
  tick?: number;
  map: string;
  /** The founding day of a free town. */
  start?: number;
  /** The episode of the old story. */
  story?: number;
  scenario?: string;
  saga?: string;
  episode?: string;
  /** The month in which that episode began, and the mark of this beginning: see beginEpisode(). */
  began?: number;
  mark?: string;
  late?: number;
  /** The word of the parting, in both towns of a saga. */
  parted?: string;
}
interface Kept {
  map?: unknown;
  tick?: unknown;
  story?: { episode?: number } | null;
  freePlay?: {
    start?: number;
    scenario?: { id?: string };
    saga?: {
      id?: string;
      book?: { id?: string };
      began?: number;
      mark?: string;
      late?: number;
      parted?: string;
    };
  } | null;
}
const word = (value: unknown) => (typeof value === 'string' ? value : undefined);
const count = (value: unknown) => (typeof value === 'number' ? value : undefined);

function cardFrom(state: Kept, game: unknown, revision: unknown): SaveCard {
  const { story, freePlay } = state;
  const saga = freePlay?.saga;
  return {
    game: word(game) ?? '',
    revision: count(revision) ?? 0,
    map: word(state.map) ?? '',
    tick: count(state.tick),
    start: count(freePlay?.start),
    story: count(story?.episode),
    scenario: word(freePlay?.scenario?.id),
    saga: word(saga?.id),
    episode: word(saga?.book?.id),
    began: count(saga?.began),
    mark: word(saga?.mark),
    late: count(saga?.late),
    parted: word(saga?.parted),
  };
}
/** Null if this is no save at all. A damaged one may still say what it was. */
export function cardOf(text: string): SaveCard | null {
  try {
    const { state, town, revision } = JSON.parse(text);
    return state && typeof state === 'object' ? cardFrom(state, town, revision) : null;
  } catch {
    return null;
  }
}
export const cardOfTown = ({ state }: Town, game: string): SaveCard =>
  cardFrom(state as unknown as Kept, game, 0);

/** Two texts of one game. Without a number only a founding day can prove it: two missing numbers are no proof. */
export const isOneGame = (one: SaveCard, two: SaveCard) =>
  one.game || two.game
    ? one.game === two.game
    : one.start !== undefined && one.start === two.start && one.map === two.map;
/** His own town and the other one of a saga that he left it for. Their numbers say nothing: each of them has its own. */
export const isPair = (home: SaveCard, away: SaveCard) =>
  !!home.saga && home.saga === away.saga && !!home.parted && home.parted === away.parted;
/** The same saga or none, the same story or none. */
export const isSameTale = (one: SaveCard, two: SaveCard) =>
  one.map === two.map &&
  one.saga === two.saga &&
  one.scenario === two.scenario &&
  (one.story === undefined) === (two.story === undefined);
/** The same episode, in the same beginning of it. */
export const isSameEpisode = (one: SaveCard, two: SaveCard) =>
  isSameTale(one, two) &&
  (['story', 'episode', 'began', 'mark', 'late'] as const).every((field) => one[field] === two[field]);

// The ways back from the last page of a town: to the first day of its episode, and to the last saved month. A save is never believed
// because of the place where it lies. It may be of an episode before, of another game, or a town that lost its saga, when a browser was
// full or a file came from somewhere else. So its content says what it is: once when the button is drawn, and again at the click,
// before one letter in the storage changes.

import { scenarioOf } from '../data/scenarios';
import { MONTH } from '../data/year';
import { today } from '../sim/calendar';
import type { Town } from '../sim/town';
import { cardOf, cardOfTown, isSameEpisode } from './saveCard';
import {
  isSameGame,
  januarySaveOf,
  mainSaveOf,
  ownsSave,
  readSave,
  type SaveName,
  startOf,
  textThere,
} from './saves';

export interface Way {
  from: SaveName;
  /** The text that was read, to the letter. */
  text: string;
  town: Town;
  /** What the button calls it. */
  name: string;
}
function read(from: SaveName, now: Town): Omit<Way, 'name'> | null {
  const text = textThere(from);
  const card = cardOf(text);
  if (!card || !isSameEpisode(card, cardOfTown(now, card.game))) return null;
  const town = readSave(from);
  return town && isSameGame(town, now) ? { from, text, town } : null;
}
/** The first day of the present episode of a saga. */
export function startWay(now: Town): Way | null {
  const saga = now.state.freePlay?.saga;
  const way = saga ? read(startOf(mainSaveOf(now)), now) : null;
  const book = way?.town.state.freePlay?.saga?.book;
  if (!way || book?.state !== 'open' || way.town.state.tick !== saga!.began * MONTH) return null;
  return { ...way, name: scenarioOf(book.id).name };
}
/** The last saved month of this town and this episode. */
export function januaryWay(now: Town): Way | null {
  const way = read(januarySaveOf(now), now);
  return way && { ...way, name: String(today(way.town).month) };
}
/** Nobody wrote there since then, and the town on the screen is still the one that lies in its own place. */
export const isStillThere = (way: Way, now: Town) => textThere(way.from) === way.text && ownsSave(now);

// A town as text, and back. A text from a browser may be old or damaged, so nothing in it is taken on trust.

import { mapOf } from '../data/maps';
import { settleAim } from './aim';
import { bathGrantDue, newBathGrant } from './bathStone';
import { bronzeNote, readBronzeNote } from './bronze';
import { mapOfTown } from './clearing';
import { shareErrands } from './errands';
import { fireOldTown } from './fire';
import { giveSurplus, renewBills } from './greatBills';
import { foldGrowth, growthFolded } from './guideFold';
import { rankOldTown } from './rank';
import { settleSaga } from './saga';
import { dropLateLetter, tickOnOpen } from './scenario';
import { goals, guide, report, tools } from './story';
import { Town } from './town';
import { upgrade } from './upgrade';
import { settleWar } from './war/wholeWar';
import { isWhole } from './whole';
import { settleContracts } from './wholeContracts';
import { dropFalseElite } from './wholeElite';
import { settleGroves } from './wholeGroves';
import { settleMoney } from './wholeMoney';
import { settleVisits } from './wholeNews';
import { dropFalsePatron } from './wholePatron';

/** It stays 2, also when the state gets something new: upgrade.ts gives older saves the present shape, and a new thing is an optional
 * book. With a higher number every older game would refuse the save, and the black box all reports of before. */
export const SAVE_VERSION = 2;

/** What stands beside the town in a save. Saves from before this was there have the empty values. */
export interface Stamp {
  /** The same for all saves of one game, from "New game" on. */
  town: string;
  /** Grows with each save, so that an older window cannot write over a newer one. */
  revision: number;
  /** Notices that the player has not seen yet. */
  waiting: string[];
}
const NO_STAMP: Stamp = { town: '', revision: 0, waiting: [] };

/** Another version of the game made it, or it is damaged. */
export type SaveProblem = 'version' | 'damaged';
export type Reading = { town: Town; stamp: Stamp } | { town: null; problem: SaveProblem };

export const saveTown = (t: Town, stamp = NO_STAMP) =>
  JSON.stringify({
    version: SAVE_VERSION,
    ...stamp,
    fullBills: bronzeNote(t),
    bathGrant: bathGrantDue(t) || undefined,
    foldedGrowth: growthFolded(t) || undefined,
    state: t.state,
  });

/** A copy of the town lives for so many ticks first: what goes wrong, goes wrong there. */
const TRIAL = 50;

export function loadTown(text: string, onError?: (error: unknown) => void): Reading {
  const damaged: Reading = { town: null, problem: 'damaged' };
  try {
    const save = JSON.parse(text);
    if (!Number.isInteger(save?.version)) return damaged;
    if (save.version < 1 || save.version > SAVE_VERSION) return { town: null, problem: 'version' };
    const state = upgrade(save.state, save.version);
    const map = mapOf(state?.map);
    dropFalseElite(state);
    const lostWalk = dropFalsePatron(state);
    settleAim(state);
    settleSaga(state);
    settleGroves(state, map);
    settleVisits(state, map);
    settleContracts(state, map);
    settleWar(state, map);
    settleMoney(state, state?.freePlay ? mapOfTown(map, state) : map);
    const surplus = renewBills(state);
    if (!isWhole(state, map)) return damaged;
    // A home may still point to a distant shrine after its walk was lost. Keep all other saves as they were.
    if (lostWalk) shareErrands(new Town(map, state));
    const trial = new Town(map, structuredClone(state));
    // Nothing moves while an opening card is open.
    for (const book of [trial.state.story, trial.state.freePlay]) if (book) book.card = -1;
    for (let i = 0; i < TRIAL; i++) trial.step();
    for (const look of [goals, guide, tools, report]) look(trial);
    const town = new Town(map, state);
    giveSurplus(town, surplus);
    readBronzeNote(town, save.fullBills);
    foldGrowth(town, save.foldedGrowth === true);
    rankOldTown(town);
    if (save.bathGrant === true) newBathGrant(town);
    fireOldTown(town);
    dropLateLetter(town);
    // A kinder number may be reached already. The list shows that before the first step.
    if (town.state.freePlay?.saga) tickOnOpen(town);
    return { town, stamp: stampOf(save) };
  } catch (error) {
    onError?.(error);
    return damaged;
  }
}

/** Reads only the stamp. */
export function readStamp(text: string): Stamp | null {
  try {
    return stampOf(JSON.parse(text));
  } catch {
    return null;
  }
}
function stampOf({ town, revision, waiting }: Partial<Stamp>): Stamp {
  return {
    town: typeof town === 'string' ? town : NO_STAMP.town,
    revision: Number.isInteger(revision) ? revision! : NO_STAMP.revision,
    waiting: Array.isArray(waiting) ? waiting.filter((name) => typeof name === 'string') : NO_STAMP.waiting,
  };
}

import { episodeOf } from '../data/episodes';
import type { ScenarioDef } from '../data/scenarios/form';
import { buildScenario } from '../sim/scenarioTown';
import type { Town } from '../sim/town';
import { endSave, type SaveName, scenarioSave } from './saveNames';

export interface Departure {
  current: Town;
  /** After Keep building the town on screen is no longer the town at the count. */
  atCount: boolean;
}

interface Saves extends Partial<Departure> {
  readSave(name: SaveName): Town | null;
  isSameGame(save: Town, town: Town): boolean;
}

/** The end of an older game can still be on disk. A count belongs only to its own game. */
export function firstDay(def: ScenarioDef, { current, atCount, readSave, isSameGame }: Saves) {
  if (atCount && current) return buildScenario(def, current).town;
  // The river town keeps its own count even after Keep building. A new play there replaces it.
  const before = def.after && episodeOf(def.after);
  if (before && 'moments' in before)
    return buildScenario(def, current ?? readSave(scenarioSave(before.id)) ?? undefined).town;
  const end = def.after ? readSave(endSave(def.after)) : null;
  const home = current ?? (end && readSave('game'));
  const counted = home?.state.story;
  const matches = end && home && counted?.ended && counted.episode === def.after && isSameGame(end, home);
  return buildScenario(def, matches ? end : undefined).town;
}

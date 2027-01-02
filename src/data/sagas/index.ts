// The sagas of the game. A folder that is right gets its files and one line here. The check names every mistake:
// bun tools/saga.ts check <folder>
import { addScenario } from '../scenarios';
import type { Episode, SagaDef } from './form';
import { readSaga } from './read';
import rivers1 from './the-rivers/1.yaml';
import rivers2 from './the-rivers/2.yaml';
import rivers3 from './the-rivers/3.yaml';
import hill from './the-rivers/4-hill.yaml';
import valley from './the-rivers/4-valley.yaml';
import rivers5 from './the-rivers/5.yaml';
import rivers from './the-rivers/saga.yaml';

const all = new Map<string, SagaDef>();
/** Also for one that is not in the list, so that the tool and the tests can play it. */
export function addSaga(def: SagaDef) {
  all.set(def.id, def);
  for (const episode of def.episodes) addScenario(episode);
}
export const hasSaga = (id: unknown): id is string => typeof id === 'string' && all.has(id);
export function sagaCalled(id: string): SagaDef {
  const def = all.get(id);
  if (!def) throw new Error(`There is no saga "${id}"`);
  return def;
}
/** The roads from here: one, or two of which an answer chooses one. */
export const episodesAfter = (saga: SagaDef, { episode }: Episode) =>
  saga.episodes.filter((one) => one.episode.number === episode.number + 1);

/** All that a player can begin. */
export const SAGAS: SagaDef[] = [
  { saga: rivers, 1: rivers1, 2: rivers2, 3: rivers3, '4-hill': hill, '4-valley': valley, 5: rivers5 },
].map((files) => {
  const { def, problems, notYet } = readSaga(files);
  if (!def) throw new Error([...problems, ...notYet].join('\n'));
  addSaga(def);
  return def;
});

// The names of all saves, and which town each belongs to. The story has one save of the game, one of the last 1 January, and the
// end of each episode to begin the next one again. Free play has one for each map, one of its last 1 January, and one of its last
// rank. A scenario has the first two under its own name.
// A place of free play may hold many towns. The first one has the names that it always had, and each further one has a tail of its
// own behind them: "free-comum", "free-comum.k3f9". No name of before ever changes.
import { episodeAfter, HOME_EPISODES } from '../data/episodes';
import { FREE_MAPS } from '../data/maps';
import { hasSaga, SAGAS, sagaCalled } from '../data/sagas';
import { BOOKS } from '../data/scenarios';
import { isInOtherTown } from '../sim/saga';
import type { Town } from '../sim/town';

/** The save that a town goes on in. */
export type MainSave = 'game' | `free-${string}` | `scenario-${string}`;
/** The last 1 January of a town. */
export type JanuarySave = 'january' | `january-${string}`;
/** The town of free play at its last rank. */
export type RankSave = `rank-${string}`;
/** The end of an episode, for the one that goes on in its town. */
export type EndSave = `end-${number}`;
export const endSave = (episode: number): EndSave => `end-${episode}`;
export const END_SAVES = HOME_EPISODES.filter(({ number }) => episodeAfter(number)).map(({ number }) =>
  endSave(number),
);
/** The first day of the present episode of a saga. */
export type StartSave = `start-${string}`;
export const startOf = (name: MainSave): StartSave => `start-${name}`;
export type SaveName = MainSave | JanuarySave | RankSave | EndSave | StartSave;
/** The save of free play on this map. */
export const freeSave = (mapKey: string): MainSave => `free-${mapKey}`;
/** The save of one more town on this map. */
export const furtherSave = (mapKey: string, tail: string): MainSave => `free-${mapKey}.${tail}`;
/** The same name without its tail: where the town lies, whichever of them it is. In a file every town has this one. */
export const plainName = <T extends SaveName>(name: T): T => name.replace(/\.\w+$/, '') as T;
export const hasTail = (name: SaveName) => name.includes('.');
/** The save of a scenario. */
export const scenarioSave = (id: string): MainSave => `scenario-${id}`;
export const sagaSave = (id: string, isAway = false) => scenarioSave(`saga-${id}${isAway ? '-away' : ''}`);
/** Where this town lies, from the town itself. Which of the towns there it is only the window knows: see mainSaveOf() in
 * saves.ts. */
export function placeOf({ state }: Town): MainSave {
  const scenario = state.freePlay?.scenario;
  if (scenario) return scenarioSave(scenario.id);
  // Never the place of the free town on the same land. The page of the sagas gives them places of their own: plan 40, step 3.
  // A saga can have two towns: the player's own, and one that he leaves again.
  if (state.freePlay?.saga) return sagaSave(state.freePlay.saga.id, isInOtherTown({ state }));
  return state.mode === 'freePlay' ? freeSave(state.map) : 'game';
}
/** The other saves of the town with this main one. */
export function januaryOf(name: MainSave): JanuarySave {
  if (name === 'game') return 'january';
  return name.startsWith('free-') ? `january-${name.slice('free-'.length)}` : `january-${name}`;
}
export const rankOfSave = (name: MainSave): RankSave => `rank-${name.slice('free-'.length)}`;
export const isMain = (name: SaveName): name is MainSave =>
  name === 'game' || name.startsWith('free-') || name.startsWith('scenario-');
export const isJanuary = (name: SaveName): name is JanuarySave => name.startsWith('january');
/** Every place of a town, whether there is one or not. */
export const PLACES_OF_TOWNS: MainSave[] = [
  'game',
  ...FREE_MAPS.map(({ key }) => freeSave(key)),
  ...BOOKS.map(({ id }) => scenarioSave(id)),
  ...SAGAS.flatMap(({ id }) => [sagaSave(id), sagaSave(id, true)]),
];
/** Everything that belongs to the town of this save. The town itself comes first. */
export function savesOf(name: MainSave): SaveName[] {
  if (name === 'game') return [name, 'january', ...END_SAVES];
  if (name.startsWith('scenario-saga-')) return [name, januaryOf(name), startOf(name)];
  return name.startsWith('free-') ? [name, januaryOf(name), rankOfSave(name)] : [name, januaryOf(name)];
}
/** The town to which this save belongs. The name alone says it, also when nothing lies there. */
export function townOf(name: SaveName): MainSave {
  if (isMain(name)) return name;
  if (name === 'january' || name.startsWith('end-')) return 'game';
  const rest = name.slice(name.indexOf('-') + 1);
  return rest.startsWith('scenario-') ? (rest as MainSave) : freeSave(rest);
}
/** The land of his own town of this saga, or those of the others. */
const landsOf = (id: string, isAway: boolean) => {
  const { home, episodes } = sagaCalled(id);
  return isAway
    ? episodes.filter(({ episode }) => episode.town === 'new' && episode.number > 1).map(({ map }) => map)
    : [home.map];
};
/** Does a town with this name belong here? Whoever changes the names in a file does not get a lake into the place of a valley. */
export function isAt(name: SaveName, town: Town): boolean {
  const { story } = town.state;
  const place = plainName(townOf(name));
  // A saga that this version cannot read leaves a free town in its place, on its own land and with a mark: see settleSaga().
  const [, id, away] = /^scenario-saga-(.+?)(-away)?$/.exec(place) ?? [];
  const isLeft = !!town.state.freePlay?.wasSaga && hasSaga(id) && landsOf(id, !!away).includes(town.map.key);
  if (town.isTest || (placeOf(town) !== place && !isLeft)) return false;
  return !name.startsWith('end-') || (!!story?.ended && name === endSave(story.episode));
}

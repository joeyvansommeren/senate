// What a building is doing now, in one word. The picture reads only this word, so the same state has the same sign
// everywhere. The promise to the player: somebody there = it has workers, nobody there = it has none.
// See docs/research/18-states-and-variations.md, section 2.

import { BUILDINGS } from '../data/buildings';
import { GOD_HOUSES } from '../data/gods';
import { fireStage } from '../sim/fire';
import { waitOf } from '../sim/goods';
import { doorsOf } from '../sim/ground';
import { isOpenPost } from '../sim/posts';
import { jobsOf } from '../sim/staff';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';

export type State =
  /** The builders are at work. */
  | 'site'
  /** The roof has caught: nobody is inside, and neighbours carry water. */
  | 'burns'
  /** The player stopped it: a trestle with a cloth stands before the door. */
  | 'paused'
  /** No street leads to it or from it. */
  | 'cutOff'
  /** It has no workers: no person, no fire, the shutters are closed. */
  | 'nobody'
  /** People, movement, smoke. */
  | 'works'
  /** Its people are there, but something does not come: empty shelves, and they look down the street. */
  | 'waits'
  /** What it makes finds no place. */
  | 'full'
  /** The town needs no more of it: somebody sweeps. */
  | 'enough'
  /** It is not the time of the year for it. */
  | 'rests';

/** How far a fire is: a smell of smoke, smoke from one roof, flames. All but the flames change nothing in the building. */
export const fireOf = fireStage;

/** The state of a building. It follows from the rules alone, so it is never saved. Homes know only two of them: scaffolding
 * and people who come belong to their quality. */
export function stateOf(t: Town, b: Bld): State {
  if (fireOf(t, b) === 'burning') return 'burns';
  if (b.kind === 'plot') return 'works';
  if (b.site) return 'site';
  if (b.paused) return 'paused';
  if (!doorsOf(t, b).length) return 'cutOff';
  if (b.house && b.change) return 'site';
  if (b.house) return b.house.shut !== undefined ? 'nobody' : b.house.level ? 'works' : 'waits';
  if (jobsOf(t, b) && !b.staffed) return 'nobody';
  // Its people have another season: boats in winter. What lies there still stays in the picture.
  if (BUILDINGS[b.kind].jobs && !jobsOf(t, b)) return 'rests';
  // A great work between two stages.
  if (b.work && !b.work.running && !isOpenPost(b)) return 'rests';
  switch (waitOf(t, b).why) {
    case 'works':
      return 'works';
    case 'goods':
    case 'land':
      return 'waits';
    case 'room':
      return 'full';
    case 'enough':
      return 'enough';
    case 'rest':
      return 'rests';
    case 'gate':
      return 'cutOff';
    case 'trouble':
      // It has its workers, but no round or no store.
      return 'waits';
  }
}

/** In these states its workers are there. */
const WITH_PEOPLE: State[] = ['works', 'waits', 'full', 'enough'];
export const hasPeople = (state: State) => WITH_PEOPLE.includes(state);

/** These have no sign of their own for "nobody", so they still turn grey: great works, which have a site around them. */
const TURNS_GREY: Kind[] = ['conduit', 'temple', ...GOD_HOUSES];
export const turnsGrey = (kind: Kind, state: State) =>
  TURNS_GREY.includes(kind) && (state === 'nobody' || state === 'paused' || state === 'cutOff');

// The scenarios of the game. A new one is a file here and one line in the list below. The check names every mistake:
// bun tools/scenario.ts check <file>
import bottomOfABowl from './bottom-of-a-bowl.yaml';
import breadForRome from './bread-for-rome.yaml';
import cookAtTheFarEnd from './cook-at-the-far-end.yaml';
import creditor from './creditor.yaml';
import type { ScenarioDef, ScenarioFeature } from './form';
import herLine from './her-line.yaml';
import longTable from './long-table.yaml';
import { readScenario } from './read';
import theDoorstones from './the-doorstones.yaml';
import theEmptyChair from './the-empty-chair.yaml';
import theIslandCart from './the-island-cart.yaml';
import theMark from './the-mark.yaml';
import thePoet from './the-poet.yaml';
import theSecondHandle from './the-second-handle.yaml';
import theWeddingLadder from './the-wedding-ladder.yaml';
import theWeightOfAKnot from './the-weight-of-a-knot.yaml';
import theWhiteOar from './the-white-oar.yaml';
import twoHems from './two-hems.yaml';

const FILES: unknown[] = [
  creditor,
  breadForRome,
  bottomOfABowl,
  longTable,
  cookAtTheFarEnd,
  theMark,
  theSecondHandle,
  twoHems,
  theWhiteOar,
  theIslandCart,
  theDoorstones,
  thePoet,
  theWeddingLadder,
  theWeightOfAKnot,
  theEmptyChair,
  herLine,
];

/** Minimum number of months between two letters that stop the clock. */
export const LETTER_GAP = 4;

const all = new Map<string, ScenarioDef>();
/** Also for a file that is not in the list, so that the tool can play it. */
export function addScenario(def: ScenarioDef) {
  all.set(def.id, def);
}
for (const file of FILES) {
  const { def, problems } = readScenario(file);
  if (!def) throw new Error(problems.join('\n'));
  addScenario(def);
}
/** The same form for the letters on the map and for an episode that starts on new ground. */
export const BOOKS = [...all.values()];
export const SCENARIOS = BOOKS.filter((def) => !def.after);
/** The original five stories and The mark keep their old counts. */
export const hasLocalGoals = (def: ScenarioDef) =>
  !!def.features || def.cartTo !== undefined || !!def.episode;
export const hasScenario = (id: string) => all.has(id);
/** Also used while reading a save, before the book itself has been checked. */
export const scenarioHas = (id: string, feature: ScenarioFeature) =>
  all.get(id)?.features?.includes(feature) ?? false;
export const scenarioFields = (id: string) => scenarioHas(id, 'vines') || scenarioHas(id, 'beer');
export function scenarioOf(id: string): ScenarioDef {
  const def = all.get(id);
  if (!def) throw new Error(`There is no scenario "${id}"`);
  return def;
}

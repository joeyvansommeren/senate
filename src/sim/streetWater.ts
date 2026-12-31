// The old tower has three outlets. A second channel or a new aqueduct is a separate way to bring water.
import { BUILDINGS } from '../data/buildings';
import { CONDUIT_WATER } from '../data/works';
import type { ScenarioBook } from './types';

export const ONE_PIPE = BUILDINGS.fountain.water!;

/** The sign writer keeps the first short walk even when a family later changes its roof. */
export function oldChannel({ answers, told }: ScenarioBook) {
  if (told.first === undefined) return ONE_PIPE;
  if (answers.includes('cups/yard') || answers.includes('cups/oven') || told.string !== undefined)
    return CONDUIT_WATER;
  const september = ['heard', 'ink', 'wheel', 'loaves'].some((letter) => letter in told);
  return answers.includes('offer/early') || september ? 2 * ONE_PIPE : ONE_PIPE;
}

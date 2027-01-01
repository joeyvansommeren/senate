// Marble. Pisae brings it from Luna. At Comum it lies in the rock itself, and a yard at such a field cuts it. In a town from before
// that, the pale rock gives stone like any other, as it always did.
import type { Rock } from '../data/stone';
import { pitBank } from './pit';
import type { Town } from './town';
import type { Bld, Good } from './types';

/** Marble was ordered, or lies here already. */
export const usesMarble = ({ state }: Pick<Town, 'state'>) =>
  !!state.flows.marble ||
  Object.values(state.freePlay?.trade.orders ?? {}).some(({ marble }) => marble && marble.kind !== 'none');

export const goodOfRock = (t: Town, rock: Rock | undefined): Good =>
  rock === 'marble' && t.state.freePlay?.marble ? 'marble' : 'stone';
/** What this yard cuts now. */
export const goodOfYard = (t: Town, b: Pick<Bld, 'x' | 'y'> & Partial<Bld>): Good =>
  t.state.freePlay?.marble ? goodOfRock(t, pitBank(t, b)?.rock) : 'stone';

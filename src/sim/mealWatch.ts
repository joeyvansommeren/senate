import type { Town } from './town';
import type { Bld, Walker } from './types';

/** Only the open town has a listener. Neither previews nor the planner write a meal history. */
export const mealWatch = new WeakMap<
  Town,
  {
    missed(home: Bld, portions: number): void;
    visited(home: Bld, shop: Bld, left: number): void;
    reserved(cart: Walker, store: Bld, units: number): void;
  }
>();

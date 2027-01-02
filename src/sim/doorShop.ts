import { BUILDINGS } from '../data/buildings';
import { FOOD_WARNING } from '../data/story';
import { HUNGER_WORDS } from '../data/text/story';
import { foodMonths } from './goods';
import { tileAt } from './ground';
import { homesOf } from './hawkers';
import { makeRoom } from './makeRoom';
import { onSale, sellsFood } from './market';
import { FOODS } from './meals';
import { homesOn } from './rounds';
import { spotFor } from './spots';
import { has } from './stores';
import { beforeShop } from './story/advice';
import { sceneOf } from './story/facts';
import type { Town } from './town';
import type { Bld, GuideStep } from './types';

/** A late delivery feeds the family before the monthly hunger count catches up. */
export const stillHungry = (b: Bld) => b.kind === 'plot' && b.live && b.hungry > 0 && !b.got.food;

/** The sign points at the family. Leave the suggested building site used by the town planner alone. */
export function doorFirst(t: Town, step: GuideStep | null) {
  if (step?.id !== 'hunger' || !t.state.freePlay || t.state.freePlay.scenario) return step;
  if (step.good || step.offers || (step.tool && step.tool !== 'food')) return step;
  if (foodMonths(t) <= FOOD_WARNING.last || t.state.money - BUILDINGS.food.cost < t.creditLimit) return step;
  const hungry = t.state.blds.filter(stillHungry);
  if (!hungry.length) return step;
  const served = new Set(t.state.blds.filter(sellsFood).flatMap((shop) => homesOf(t, shop)));
  const missed = hungry.filter((b) => !served.has(b)).sort((a, b) => b.hungry - a.hungry)[0];
  if (!missed) return step;
  const place = tileAt(t, missed.x, missed.y);
  const first = beforeShop(sceneOf(t), missed);
  if (first)
    return {
      ...step,
      place: first.place,
      task: first.task!,
      tool: first.tool ?? undefined,
      ...(first.id && { id: first.id }),
      ...(first.good && { good: first.good }),
    };
  if (!spotFor(t, 'food', place)) return makeRoom(t, 'food', missed);
  return { ...step, place, task: HUNGER_WORDS.shop, tool: 'food' as const };
}

/** Prefer an active seller on overlapping rounds. A stopped shop is still worth inspecting. */
export function doorShop(t: Town, home: Bld) {
  const shops = t.state.blds.filter((b) => sellsFood(b) && homesOf(t, b).includes(home));
  const shop = shops.find((b) => b.staffed && !b.paused && !b.site) ?? shops[0];
  if (!shop) return;
  const round =
    t.state.beats.findIndex((beat) => shop.beats.includes(beat.id) && homesOn(t, beat.tiles).has(home.id)) +
    1;
  const units = FOODS.reduce((sum, good) => sum + (onSale(shop, good) ? has(shop, good) : 0), 0);
  return { shop, round, units };
}

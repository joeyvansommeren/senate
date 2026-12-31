// Vines and olive trees in the hand. They lie in the same list as the crops and are drawn with the same stroke. A press in
// the hand shows its hill and all its plants before anybody pays.
import { BUILDINGS } from '../data/buildings';
import { BUILDING_NAMES } from '../data/text';
import { CROP_NAMES, FIELD_TOOL } from '../data/text/fields';
import { PLANT_NAMES, GROVE_TOOL as words } from '../data/text/vines';
import { GROVE, PLANTS, PRESSES } from '../data/vines';
import { today } from '../sim/calendar';
import { tilesIn, xyOf } from '../sim/ground';
import {
  bearing,
  clearGrove,
  type GrovePreview,
  groveAt,
  hasVines,
  layPress,
  plantGrove,
  plantOf,
  plantsOf,
  pressYear,
  previewGrove,
  previewPress,
  reachOfPress,
  roomOfPress,
  waitOfPress,
  yearsOf,
} from '../sim/groves';
import type { PressAhead } from '../sim/pressWork';
import type { Bld, Kind, Plant } from '../sim/types';
import type { Sowing } from '../view/view';
import { paintNote, rectangle } from './brushNote';
import { html } from './dom';
import { inHalves, type MonthLook, monthsOfPress, yearHtml } from './farmYear';
import { game, hideCard } from './game';
import { painted } from './paint';
import { riverNote } from './river';
import { play } from './sound';

export type PressKind = 'winePress' | 'olivePress';
export const isPressKind = (kind: Kind): kind is PressKind => PRESSES.includes(kind);
export const presses = (plant?: Plant): Bld[] =>
  hasVines(game.town)
    ? game.town.listOf('presses', PRESSES).filter((b) => !plant || plantOf(b) === plant)
    : [];
/** A plant is offered as soon as its press stands. */
export const plantsNow = (): Plant[] => (['vine', 'olive'] as const).filter((one) => presses(one).length > 0);

// ---------- words ----------
/** "September next year", or "November in 2 years". */
export function whenIn(months: number) {
  const { month } = today(game.town);
  const all = month - 1 + months;
  return words.when((all % 12) + 1, Math.floor(all / 12));
}
/** The first harvest is half of it. */
function harvestSays(
  plant: Plant,
  units: number,
  first: number,
  next = units * (bearing(plant, first) || 1),
) {
  return html(
    `<p>${words.first(whenIn(first), inHalves(next))}</p>`,
    next < units && `<p class="dim">${words.later(inHalves(units))}</p>`,
  );
}
/** The twelve months of a press whose plants all bear: what it wants when they are grown. */
export const usualYear = (plant: Plant): MonthLook[] => {
  const { cares, picks } = PLANTS[plant];
  return Array.from({ length: 12 }, (_, i) =>
    picks.includes(i + 1) ? 'reap' : cares.includes(i + 1) ? 'work' : 'idle',
  );
};
/** Plants that still have to grow show their harvest as an outline. */
export const yearOfPress = (b: Bld): MonthLook[] => monthsOfPress(pressYear(game.town, b), plantOf(b));

// ---------- the brush ----------
interface Stroke {
  plant: Plant;
  tiles: number[];
  isErasing: boolean;
}
let stroke: Stroke | undefined;
/** The press that this place belongs to: the one that tends the plant, or the nearest one. */
function pressAt(tile: number, plant: Plant, preview?: GrovePreview): Bld | undefined {
  const { town } = game;
  const id = preview?.tiles.find((one) => one.tile === tile)?.press || groveAt(town, tile)?.press;
  if (id) return town.bld(id);
  const [x, y] = xyOf(town, tile);
  const far = (b: Bld) => Math.max(Math.abs(x - b.x - 1), Math.abs(y - b.y - 1));
  return [...presses(plant)].sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
}
function sowingOf(plant: Plant, press: Bld | undefined, more: Partial<Sowing>): Sowing {
  const { town } = game;
  const landOf = (b: Bld) => [
    ...reachOfPress(town, b.id),
    ...tilesIn(town, b.x, b.y, BUILDINGS[b.kind].size),
  ];
  const all = presses(plant);
  const open = all.filter((b) => roomOfPress(town, b.id) > 0).flatMap((b) => reachOfPress(town, b.id));
  return {
    sown: new Map(),
    plant,
    planted: [],
    clears: [],
    refused: [],
    reach: press ? landOf(press) : [],
    others: all.filter((b) => b !== press).flatMap(landOf),
    free: [...new Set(open)].filter((tile) => !groveAt(town, tile) && !more.planted?.includes(tile)),
    ...more,
  };
}
export interface Held {
  words: string;
  isBad: boolean;
  press?: Bld;
}
/** The brush with a plant is over this tile, perhaps in a drag that began at "from". */
export function holdGrove(plant: Plant, tile: number, from?: number, isErasing = false): Held {
  const { town, view } = game;
  const tiles = from === undefined ? [tile] : rectangle(from, tile);
  stroke = { plant, tiles, isErasing };
  if (isErasing) {
    const clears = tiles.filter((one) => groveAt(town, one));
    const press = pressAt(tile, plant);
    view.hints.sowing = sowingOf(plant, press, { clears, refused: clears.length ? clears : [tile] });
    paintNote(clears.length ? html(`<h2>${words.clear(clears.length)}</h2>`, oldestSays(clears)) : '');
    return { words: '', isBad: false, press };
  }
  const preview = previewGrove(town, plant, tiles);
  const fresh = preview.tiles.filter(({ lack, same }) => !lack && !same);
  const isFull = preview.tiles.some(({ lack }) => lack === 'hands');
  const refused = preview.tiles
    .filter(({ lack, tile: one }) => lack === 'hands' || lack === 'money' || (lack && one === tile))
    .map((one) => one.tile);
  const press = pressAt(tile, plant, preview);
  view.hints.sowing = sowingOf(plant, press, { planted: fresh.map((one) => one.tile), refused });
  if (!fresh.length) {
    hideCard();
    const isQuiet = preview.tiles.every(({ same, lack }) => same || (from === undefined && lack === 'taken'));
    return isQuiet ? { words: '', isBad: false, press } : { words: preview.why, isBad: true, press };
  }
  if (from === undefined) {
    hideCard();
    return { words: '', isBad: false, press };
  }
  const onHill = fresh.filter((one) => one.isHill).length;
  paintNote(
    html(
      `<h2>${PLANT_NAMES[plant]} <span class="dim">${FIELD_TOOL.coins(preview.cost)}</span></h2>`,
      harvestSays(plant, preview.units, preview.first),
      preview.crops.length > 0 &&
        `<p class="warn">${FIELD_TOOL.goes(preview.crops.map(([crop, n]) => [CROP_NAMES[crop], n]))}</p>`,
      onHill < fresh.length && `<p class="dim">${words.onHill(onHill, fresh.length)}</p>`,
      isFull && `<p class="warn">${FIELD_TOOL.full}</p>`,
    ),
  );
  return { words: '', isBad: false, press };
}
/** Before somebody takes them away he hears how old the oldest one is. */
export function oldestSays(tiles: number[]) {
  const { town } = game;
  const [oldest] = [...tiles].sort((a, b) => groveAt(town, a)!.since - groveAt(town, b)!.since);
  return oldest === undefined
    ? ''
    : `<p>${words.age(groveAt(town, oldest)!.plant, yearsOf(town, oldest))}</p>`;
}
/** The button went up. */
export function finishGrove() {
  const now = stroke;
  stroke = undefined;
  hideCard();
  if (!now) return;
  const { plant, tiles, isErasing } = now;
  if (isErasing ? clearGrove(game.town, tiles) : plantGrove(game.town, plant, tiles))
    play(isErasing ? 'remove' : 'place');
}
export const dropGrove = () => {
  stroke = undefined;
};

// ---------- a press in the hand ----------
/** First what the wait costs. For a town without bread or without a reserve it is a warning, and never a no. */
function waitSays(kind: PressKind, cost: number, harvest: PressAhead) {
  const { months, coins, worry, left } = waitOfPress(game.town, kind, cost, harvest);
  const why = worry === 'bread' ? words.noBread : worry && words.noReserve(left);
  const line = words.wait(plantOf({ kind }), whenIn(months), coins);
  return `<p${why ? ' class="state warn"' : ''}><span>${why ? `${why} ` : ''}${line}</span></p>`;
}
/** The house with its plants, before anybody pays. */
export function holdPress(kind: PressKind, x: number, y: number) {
  const { town, view } = game;
  const plan = previewPress(town, kind, x, y);
  const plant = plantOf({ kind });
  const all = plan.plants.length + plan.old;
  const { size } = BUILDINGS[kind];
  const planted = new Set(plan.plants);
  // The house alone would be cheap enough, but it comes with its plants.
  const short = Math.ceil(plan.cost - (town.state.money - town.creditLimit));
  if (view.hints.ghost && short > 0) view.hints.ghost.bad = true;
  view.hints.sowing = {
    ...sowingOf(plant, undefined, { planted: plan.plants }),
    reach: [...plan.tiles, ...tilesIn(town, x, y, size)],
    free: plan.tiles.filter((tile) => !planted.has(tile)),
  };
  paintNote(
    html(
      `<h2>${BUILDING_NAMES[kind]} <span class="dim">${FIELD_TOOL.coins(plan.cost)}</span></h2>`,
      short > 0 ? `<p class="warn">${words.short(short)}</p>` : waitSays(kind, plan.cost, plan.harvest),
      riverNote([{ kind, x, y }]),
      harvestSays(plant, plan.units, plan.harvest.first ?? 0, plan.harvest.units),
      plan.old > 0 && `<p>${words.takes(plan.old, plant)}</p>`,
      `<p${plan.onHill < all ? ' class="warn"' : ''}>${words.onHill(plan.onHill, all)}</p>`,
      yearHtml(usualYear(plant)),
    ),
  );
}
/** The click. The id of the house, or 0. */
export function buildPress(kind: PressKind, x: number, y: number): number {
  const b = layPress(game.town, kind, x, y);
  if (b) hideCard();
  return b?.id ?? 0;
}
export const hasRoom = (id: number) => roomOfPress(game.town, id) > 0;

// ---------- in the list beside the tools ----------
export const plantPicture = (plant: Plant) => painted(plant === 'vine' ? 'vine' : 'oliveTree', true);
export function plantRow(plant: Plant, isInHand: boolean): string {
  const { picks } = PLANTS[plant];
  return html(
    `<button class="crop" data-do="crop" data-crop="${plant}" data-key="${plant}" aria-pressed="${isInHand}">`,
    `${plantPicture(plant)}<span><b>${PLANT_NAMES[plant]}</b><small>${FIELD_TOOL.when(picks[0], false)}</small></span>`,
    `${yearHtml(usualYear(plant), undefined, false)}</button>`,
  );
}
export const pressRow = (b: Bld) =>
  `<div class="crop farm" data-key="farm"><span></span><span><b>${BUILDING_NAMES[b.kind]}</b><small>${FIELD_TOOL.count(plantsOf(game.town, b.id).length, GROVE.most)}</small></span>${yearHtml(yearOfPress(b))}</div>`;

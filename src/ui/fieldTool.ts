// The brush for the fields. A crop, a drag, and the plants stand there: a rectangle from the place where the button went down
// to the mouse. A click lays one tile. Beside the tools stand all crops with their months, and below them the year of the
// farm under the mouse: who holds a second crop sees its empty months fill up.
import { BREW_YEAR } from '../data/beer';
import { CROPS, FIELD_CROPS, FIELDS } from '../data/fields';
import { BUILDING_NAMES } from '../data/text';
import { CROP_NAMES, fedForYear as feeds, FIELD_TOOL as words } from '../data/text/fields';
import { PLANT_NAMES } from '../data/text/vines';
import { RIVER_WORDS } from '../data/text/weather';
import { PLANTS, PRESSES } from '../data/vines';
import { isTooMuchBarley } from '../sim/barleyUse';
import { today } from '../sim/calendar';
import { isWatered, unitsOf } from '../sim/fieldLand';
import {
  beansPay,
  changesOf,
  clearFields,
  type FieldPreview,
  farmYear,
  fieldAt,
  fieldsOf,
  firstHarvest,
  hasCrop,
  hasFields,
  layFarm,
  losesToFarm,
  previewClear,
  previewFarm,
  previewFields,
  reachOf,
  restOf,
  sowFields,
  yearWith,
} from '../sim/fields';
import { type FarmMonth, isTooLate, yearOf } from '../sim/fieldWork';
import { lowTiles } from '../sim/flood';
import { tileAt, tilesIn, xyOf } from '../sim/ground';
import { groveAt, isPress, reachOfPress } from '../sim/groves';
import { monthsFrom } from '../sim/seasons';
import type { Bld, FieldCrop, Kind, Plant } from '../sim/types';
import { middleOf, type Point, TILE_X, TILE_Y } from '../view/camera';
import type { Sowing } from '../view/view';
import { paintNote, rectangle } from './brushNote';
import { $, html, onAction, paint } from './dom';
import { inHalves, type MonthLook, monthsOfCrop, monthsOfFarm, yearHtml } from './farmYear';
import { commands, game, hideCard } from './game';
import { dropGrove, finishGrove, holdGrove, plantRow, plantsNow, presses, pressRow } from './groveTool';
import { helpButton } from './handbook/topics';
import { placeCard } from './mapCard';
import { painted } from './paint';
import { riverNote } from './river';
import { play } from './sound';

/** The list of the crops never changes its order, so that the hand learns the place. */
const ORDER: FieldCrop[] = ['wheat', 'barley', 'millet', 'beans', 'vegetables'];
/** The crops that this town knows. */
const cropsNow = () => ORDER.filter((one) => FIELD_CROPS.includes(one) && hasCrop(game.town, one));
let crop: FieldCrop = 'wheat';
/** Vines or olive trees in the hand instead of a crop. */
let plant: Plant | undefined;
/** The press under the mouse, while a plant is in the hand. */
let press: Bld | undefined;
const isPlant = (one: FieldCrop | Plant): one is Plant => one in PLANTS;
export function takeCrop(next: FieldCrop | Plant) {
  plant = isPlant(next) ? next : undefined;
  if (!isPlant(next)) crop = next;
  farm = press = undefined;
}
/** What can be drawn now: crops with a farmhouse, and each plant with its press. */
const listNow = (): (FieldCrop | Plant)[] => [...(farmhouses().length ? cropsNow() : []), ...plantsNow()];
export function takeNextCrop() {
  const list = listNow();
  takeCrop(list[(list.indexOf(plant ?? crop) + 1) % list.length]);
}

/** Fields need a farmhouse, and plants a press. */
export const hasFieldTool = () => hasFields(game.town) && listNow().length > 0;

// ---------- the farm under the mouse ----------
interface FarmNow {
  id: number;
  tiles: number;
  months: MonthLook[];
  before: MonthLook[];
}
let farm: FarmNow | undefined;
const farmhouses = () => game.town.listOf('farmhouses', ['farmhouse']);
/** The land of all houses. It changes only with the layout. */
let land = {
  town: undefined as unknown,
  revision: -1,
  reach: new Map<number, number[]>(),
  /** All tiles of the houses that still have a free hand. */
  open: [] as number[],
};
function reachNow() {
  const { town } = game;
  if (land.town !== town || land.revision !== town.revision) {
    const reach = new Map(farmhouses().map(({ id }) => [id, reachOf(town, id)]));
    const free = [...reach].filter(([id]) => fieldsOf(town, id).length < FIELDS.most);
    land = {
      town,
      revision: town.revision,
      reach,
      open: [...new Set(free.flatMap(([, tiles]) => tiles))],
    };
  }
  return land;
}
/** The house that this place belongs to: the one that works the tile, or the nearest one. */
function houseAt(tile: number, preview?: FieldPreview): number | undefined {
  const { town } = game;
  const own = preview?.tiles.find((one) => one.tile === tile)?.farm || fieldAt(town, tile)?.farm;
  if (own) return own;
  const [x, y] = xyOf(town, tile);
  const far = (b: Bld) => Math.max(Math.abs(x - b.x - 1), Math.abs(y - b.y - 1));
  return [...farmhouses()].sort((a, b) => far(a) - far(b) || a.id - b.id)[0]?.id;
}
/** Without a drag: what its year would be if this crop took all its free hands. In a drag: what it is after this stroke. */
function farmOf(id: number, preview?: FieldPreview): FarmNow {
  const { town } = game;
  const now = monthsOfFarm(farmYear(town, id));
  const change = preview && changesOf(town, preview).farms.find((one) => one.id === id);
  if (change)
    return {
      id,
      tiles: change.tiles,
      months: monthsOfFarm(change.after),
      before: monthsOfFarm(change.before),
    };
  const months = preview || !restOf(town, id, crop).length ? now : monthsOfFarm(yearWith(town, id, crop));
  return { id, tiles: fieldsOf(town, id).length, months, before: now };
}

/** The crop that this house needs most, and has land for. Before its first harvest that is the one that feeds somebody
 * soonest. After it he has time, and then it is the one that fills most of the empty months: see idleAfterHarvest(). */
export function bestCropFor(id: number): FieldCrop {
  const { town } = game;
  const idle = (year: MonthLook[]) => year.filter((look) => look === 'idle').length;
  const now = idle(monthsOfFarm(farmYear(town, id)));
  const fills = (one: FieldCrop) =>
    restOf(town, id, one).length ? now - idle(monthsOfFarm(yearWith(town, id, one))) : -1;
  // The bits of a load stay in the house from its first harvest on.
  const isYoung = !town.bld(id)?.bits;
  const worth = (one: FieldCrop) => {
    // Barley is for who knows what he wants it for.
    if (one === 'barley') return Math.min(0, fills(one));
    if (!isYoung) return one === 'beans' && !beansPay(town) ? Math.min(0, fills(one)) : fills(one);
    const { wait, part } = firstHarvest(town, one);
    return fills(one) > 0 && part === 1 ? 100 - wait : 0;
  };
  // The first of equal ones stays first.
  return cropsNow().sort((a, b) => worth(b) - worth(a))[0];
}

// ---------- the stroke ----------
interface Stroke {
  preview?: FieldPreview;
  clears: number[];
}
let stroke: Stroke | undefined;
/** What the crops cost that the brush would sow now. */
export const brushPrice = () => stroke?.preview?.cost ?? 0;
function sowingOf(house: number | undefined, more: Partial<Sowing>): Sowing {
  const { reach, open } = reachNow();
  const own = house === undefined ? undefined : game.town.bld(house);
  const around = own ? tilesIn(game.town, own.x, own.y, 3) : [];
  const others = farmhouses().filter(({ id }) => id !== house);
  return {
    sown: new Map(),
    clears: [],
    refused: [],
    reach: [...(reach.get(house ?? -1) ?? []), ...around],
    others: others.flatMap(({ id, x, y }) => [...(reach.get(id) ?? []), ...tilesIn(game.town, x, y, 3)]),
    // A tile that nobody can work does not invite, and dry land does not invite vegetables.
    free: open.filter(
      (tile) =>
        !more.sown?.has(tile) &&
        !fieldAt(game.town, tile) &&
        (!CROPS[crop].isPicked || isWatered(game.town, tile)),
    ),
    ...more,
  };
}

/** The brush is over this tile, perhaps in a drag that began at "from". Gives words for the pointer when something is wrong. */
export function holdBrush(tile: number, from?: number, isErasing = false): { words: string; isBad: boolean } {
  const { town, view } = game;
  // The last farmhouse or press of what he holds may be gone.
  if (!listNow().includes(plant ?? crop)) takeCrop(listNow()[0] ?? 'wheat');
  if (plant) {
    const held = holdGrove(plant, tile, from, isErasing);
    press = held.press;
    paintCrops();
    return held;
  }
  const all = from === undefined ? [tile] : rectangle(from, tile);
  if (isErasing) {
    const { tiles: clears } = previewClear(town, all);
    stroke = { clears };
    farm = undefined;
    view.hints.sowing = sowingOf(houseAt(tile), { clears, refused: clears.length ? [] : [tile] });
    showFarm(houseAt(tile));
    paintNote(clears.length ? `<h2>${words.clear(clears.length)}</h2>` : '');
    return { words: '', isBad: false };
  }
  const preview = previewFields(town, crop, all);
  const fresh = preview.tiles.filter(({ lack, same }) => !lack && !same);
  stroke = { preview, clears: [] };
  const house = houseAt(tile, preview);
  // A tree in the middle of a stroke is no mistake. That nobody has a free hand is worth knowing.
  const isFull = preview.tiles.some(({ lack }) => lack === 'hands');
  const refused = preview.tiles
    .filter(
      ({ lack, tile: one }) =>
        lack === 'hands' || lack === 'money' || lack === 'water' || (lack && one === tile),
    )
    .map((one) => one.tile);
  view.hints.sowing = sowingOf(house, { sown: new Map(fresh.map((one) => [one.tile, crop])), refused });
  showFarm(house, from === undefined ? undefined : preview);
  if (!fresh.length) {
    hideCard();
    // Over a house or a street the hand only passes, and a field that is there already is no mistake.
    const isQuiet = preview.tiles.every(({ same, lack }) => same || (from === undefined && lack === 'taken'));
    return isQuiet ? { words: '', isBad: false } : { words: isFull ? words.full : preview.why, isBad: true };
  }
  if (from === undefined) {
    hideCard();
    return { words: '', isBad: false };
  }
  const loses = changesOf(town, preview).loses;
  view.hints.loses = loses.filter(({ loses: units }) => units > 0).map(({ id }) => id);
  const gone = [
    ...new Set(preview.replaces.filter(({ grown }) => grown > 0).map((one) => CROP_NAMES[one.crop])),
  ];
  const units = Object.values(preview.gives).reduce((sum, n) => sum + n, 0);
  paintNote(
    html(
      `<h2>${CROP_NAMES[crop]} <span class="dim">${words.coins(preview.cost)}</span></h2>`,
      harvestSays(crop, units),
      riverSays(fresh.map(({ tile }) => tile)),
      crop === 'barley' && barleySays(units),
      helpersSay(house, preview),
      lateSays(house, preview),
      gone.length > 0 && `<p class="warn">${words.loses(gone)}</p>`,
      isFull && `<p class="warn">${words.full}</p>`,
    ),
  );
  return { words: '', isBad: false };
}
/** So many of these tiles get mud from the river in some years. */
function riverSays(tiles: number[]) {
  const low = lowTiles(game.town);
  const many = tiles.filter((tile) => low.has(tile)).length;
  return many > 0 && `<p class="dim">${RIVER_WORDS.field(many)}</p>`;
}
/** Barley feeds fewer people than its harvest promises, because bakers leave it. */
const barleySays = (units: number) =>
  html(
    `<p>${words.barley}${game.town.rules.beer ? ` ${words.brewer(BREW_YEAR.barley)}` : ''}</p>`,
    isTooMuchBarley(game.town, units) && `<p class="warn">${words.tooMuch}</p>`,
  );
/** One large crop is more than ten people can cut. Before he sows it, he hears how many the town must send, and when. */
function helpersSay(house: number | undefined, preview: FieldPreview) {
  const change = changesOf(game.town, preview).farms.find(({ id }) => id === house);
  return change ? townSends(change.after, change.before) : '';
}
/** Sown after its season it gives nothing this year, and still its house wants people until that season is over. Not if they
 * have other work in these months: then it costs nothing more. */
function lateSays(house: number | undefined, preview: FieldPreview) {
  const { town } = game;
  const change = isTooLate(town, crop) && changesOf(town, preview).farms.find(({ id }) => id === house);
  if (!change) return '';
  const { month } = today(town);
  const months = Array.from(
    { length: monthsFrom(month, CROPS[crop].reaps.at(-1)!) + 1 },
    (_, i) => month + i,
  );
  const paid = months.map((one) => {
    const at = (one - 1) % 12;
    return change.after[at].hands - change.before[at].hands;
  });
  const people = Math.max(...paid);
  return people > 0 ? `<p class="warn">${words.late(people, (months.at(-1)! % 12) + 1)}</p>` : '';
}
/** In its busiest month, and only when that is more than before. */
function townSends(after: FarmMonth[], before: FarmMonth[] = []) {
  const most = Math.max(...after.map(({ helpers }) => helpers));
  if (most <= Math.max(0, ...before.map(({ helpers }) => helpers))) return '';
  const { month } = after.find(({ helpers }) => helpers === most)!;
  return `<p class="dim">${words.helpers(month)}: ${words.people(most)}</p>`;
}

/** The first harvest, and a full year after it if somebody sows late. */
function harvestSays(one: FieldCrop, units: number, isNewHouse = false, name = '') {
  if (CROPS[one].isPicked) return `<p>${words.harvest(words.yearly, inHalves(units), feeds(units))}</p>`;
  const { month, isNextYear, part } = firstHarvest(game.town, one, isNewHouse);
  const when = words.when(month, isNextYear);
  const isLate = inHalves(units * part) !== inHalves(units);
  return html(
    `<p>${words.harvest(name ? words.first(name, when) : when, inHalves(units * part), isLate ? 0 : feeds(units))}</p>`,
    isLate && `<p class="dim">${words.later(inHalves(units), feeds(units))}</p>`,
  );
}
/** Crops under a new street, a ditch or the line of an aqueduct go without a question, because Undo brings them back. So he
 * sees and reads it before. */
export function cropsUnder(tiles: number[]): { lost: number[]; crops: string } {
  const { town } = game;
  const lost = tiles.filter((tile) => fieldAt(town, tile) || groveAt(town, tile));
  const count = new Map<string, number>();
  for (const tile of lost) {
    const field = fieldAt(town, tile);
    const name = field ? CROP_NAMES[field.crop] : PLANT_NAMES[groveAt(town, tile)!.plant];
    count.set(name, (count.get(name) ?? 0) + 1);
  }
  return { lost, crops: lost.length ? words.goes([...count]) : '' };
}
/** The button went up. */
export function finishStroke() {
  $('drawer').classList.remove('draws');
  if (plant) return finishGrove();
  const { town } = game;
  const now = stroke;
  stroke = undefined;
  hideCard();
  if (now?.clears.length) {
    clearFields(town, now.clears);
    play('remove');
  } else if (
    now?.preview &&
    sowFields(
      town,
      crop,
      now.preview.tiles.map(({ tile }) => tile),
    )
  )
    play('place');
}
export function dropBrush() {
  dropGrove();
  stroke = undefined;
  farm = press = undefined;
}

// ---------- a farmhouse in the hand ----------
/** The house with its first field, before anybody pays. */
export function holdFarm(x: number, y: number) {
  const { town, view } = game;
  const plan = previewFarm(town, x, y);
  const reach = new Set(plan.tiles);
  for (const tile of tilesIn(town, x, y, 3)) reach.add(tile);
  const sown = new Map(plan.sown.map((tile) => [tile, plan.crop]));
  view.hints.sowing = {
    ...sowingOf(undefined, { sown }),
    reach: [...reach],
    free: plan.tiles.filter((tile) => !sown.has(tile) && !fieldAt(town, tile)),
  };
  view.hints.loses = losesToFarm(town, x, y, plan)
    .filter(({ loses }) => loses > 0)
    .map(({ id }) => id);
  const gives = previewUnits(plan.crop, plan.sown);
  const year = yearOf({ [plan.crop]: plan.sown.length }, town.state.policy.harvest === 'help');
  paintNote(
    html(
      `<h2>${BUILDING_NAMES.farmhouse} <span class="dim">${words.coins(plan.cost)}</span></h2>`,
      harvestSays(plan.crop, gives, true, CROP_NAMES[plan.crop]),
      riverNote([{ kind: 'farmhouse', x, y }]),
      riverSays(plan.sown),
      townSends(year),
      yearHtml(monthsOfFarm(year)),
    ),
  );
}
const previewUnits = (one: FieldCrop, tiles: number[]) =>
  tiles.reduce((sum, tile) => sum + unitsOf(game.town, one, tile), 0);
/** The click. The id of the house, or 0. The brush comes into the hand after it, with the crop that fills its year. */
export function buildFarm(x: number, y: number): number {
  const b = layFarm(game.town, x, y);
  if (!b) return 0;
  hideCard();
  takeCrop(bestCropFor(b.id));
  return b.id;
}

// ---------- the note at the mouse ----------
/** In each picture. The note keeps off the house in the hand, and off the corner of the stroke that the hand moves. */
export function placeFieldNote() {
  const { tool, view, town } = game;
  if (
    (tool !== 'field' && tool !== 'farmhouse' && !PRESSES.includes(tool as Kind)) ||
    $('crossing').hidden ||
    !view.hints.sowing
  )
    return;
  const { ghost } = view.hints;
  const { world } = view;
  const points = ghost
    ? tilesIn(town, ghost.x, ghost.y, 3).map((tile): Point => {
        const [x, y] = middleOf(view, town, tile);
        return [world.x + x * world.scale.x, world.y + y * world.scale.y];
      })
    : [];
  placeCard(points, false, ghost ? 130 * world.scale.x : undefined);
}

// ---------- the crops beside the tools ----------
function showFarm(id: number | undefined, preview?: FieldPreview) {
  farm = id === undefined ? undefined : farmOf(id, preview);
  paintCrops();
}
function paintCrops() {
  const box = $('drawer');
  // In a small window only the crop in the hand and the farm stay while he draws.
  box.classList.toggle('draws', game.drag?.kind === 'field');
  if (game.tool === 'field' && !box.hidden && box.classList.contains('crops')) paint(box, cropsHtml());
}
/** The map moves as little as it can, until no panel lies over the land of this house. */
export function showLand(id: number) {
  const { town, view } = game;
  const b = town.bld(id);
  const land = b && isPress(b) ? reachOfPress(town, id) : (reachNow().reach.get(id) ?? []);
  const spots = land.map((tile) => middleOf(view, town, tile));
  if (!b || !spots.length) return;
  const { world } = view;
  const { x: scale } = world.scale;
  const span = (axis: 0 | 1, start: number, half: number) => {
    const all = spots.map((spot) => start + spot[axis] * scale);
    return [Math.min(...all) - half * scale, Math.max(...all) + half * scale] as const;
  };
  const [left, right] = span(0, world.x, TILE_X);
  const [top, bottom] = span(1, world.y, TILE_Y);
  const edge = (name: string, side: 'left' | 'top' | 'bottom', none: number) => {
    const box = $(name).getBoundingClientRect();
    return box.width && box.height ? box[side] : none;
  };
  const roof = edge('bar', 'bottom', 0);
  // A guide inside the cabinet takes no room below the fields.
  const guide = $('guide').getBoundingClientRect();
  const floor = Math.min(
    edge('plans', 'top', innerHeight),
    guide.width && !guide.left ? guide.top : innerHeight,
  );
  const news = edge('notice', 'bottom', roof);
  const wall = Math.min(edge('drawer', 'left', innerWidth), edge('tools', 'left', innerWidth));
  // What is too large for the open part stands in its middle.
  const shift = (from: number, to: number, low: number, high: number) =>
    to - from > high - low ? (low + high - from - to) / 2 : Math.max(0, low - from) + Math.min(0, high - to);
  const dx = shift(left, right, 0, wall);
  const dy = shift(top, bottom, floor - news >= bottom - top ? news : roof, floor);
  if (!dx && !dy) return;
  const house = tileAt(town, b.x + 1, b.y + 1);
  const [x, y] = middleOf(view, town, house);
  view.goTo(town, house, [world.x + x * scale + dx, world.y + y * scale + dy]);
}
/** Each crop as it looks when it is ripe. */
export const cropPicture = (one: FieldCrop) =>
  painted(one === 'beans' ? 'bean-plant' : one === 'vegetables' ? 'vegetable-plant' : one, true);
const seasonOf = (one: FieldCrop) => {
  const { reaps, isPicked } = CROPS[one];
  return isPicked ? words.wet : words.when(reaps[0], false);
};
export function cropsHtml(): string {
  farm ??= farmhouses().length ? farmOf(farmhouses()[0].id) : undefined;
  const crops = farmhouses().length ? cropsNow() : [];
  const rows = crops.map((one) =>
    html(
      `<button class="crop" data-do="crop" data-crop="${one}" data-key="${one}" aria-pressed="${!plant && one === crop}">`,
      `${cropPicture(one)}<span><b>${CROP_NAMES[one]}</b><small>${seasonOf(one)}</small></span>`,
      `${yearHtml(monthsOfCrop(one), undefined, false)}</button>`,
    ),
  );
  const house = plant && (press ?? presses(plant)[0]);
  return html(
    `<div data-key="crops" role="group" aria-label="${words.name}"><h3>${words.name}${helpButton('fields')}</h3>${rows.join('')}`,
    ...plantsNow().map((one) => plantRow(one, one === plant)),
    house && pressRow(house),
    !plant &&
      farm &&
      `<div class="crop farm" data-key="farm"><span></span><span><b>${words.farm}</b><small>${words.count(farm.tiles, FIELDS.most)}</small></span>${yearHtml(farm.months, farm.before)}</div>`,
    '</div>',
  );
}

onAction({
  crop: ({ dataset }) => {
    takeCrop(dataset.crop as FieldCrop | Plant);
    commands.lookNow();
    commands.refresh();
  },
  /** From the panel of a farmhouse, and from the first lesson. */
  'lay-fields': ({ dataset }) => {
    const id = Number(dataset.id);
    takeCrop((dataset.crop as FieldCrop | Plant | undefined) ?? bestCropFor(id));
    commands.setTool('field');
    const b = game.town.bld(id);
    if (!b) return;
    if (isPress(b)) press = b;
    else showFarm(id);
    showLand(id);
  },
});

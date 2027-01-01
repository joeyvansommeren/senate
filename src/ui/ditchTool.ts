// A ditch in the hand. A drag begins at the water and follows the ground. The land beside it turns green, each field says
// what it gains, and a card says the price, what it is for, and at most one bad thing. The button goes up, and it is dug.
// Only a marsh asks first, because its reeds do not come back.
import { BUILDINGS } from '../data/buildings';
import { TERRAIN } from '../data/terrain';
import { inSentence } from '../data/text';
import { FIELD_TOOL } from '../data/text/fields';
import { FIELD_WORDS, DITCH_CARD as words } from '../data/text/fieldWater';
import { GROVE_TOOL } from '../data/text/vines';
import { pieceAt } from '../sim/beautyLayout';
import { type DitchPreview, digDitch, previewDitch } from '../sim/ditches';
import { cutAt } from '../sim/ditchLine';
import { ditchesFor } from '../sim/ditchSpots';
import { groveAt } from '../sim/groves';
import { LEVEL, type Point, project } from '../view/camera';
import { elbow } from './aim';
import { $, html, onAction, paint } from './dom';
import { cropsUnder } from './fieldTool';
import { dropDrag, game, hideCard, LOOK_AGAIN, redrawMarks } from './game';
import { focusChoice, pinCard, placeCard } from './mapCard';
import { play } from './sound';

/** The card waits for his answer about the marsh. */
export const asksAboutMarsh = () => !!game.ditch?.isPinned;
export function dropDitch() {
  if (game.ditch) hideCard();
  game.ditch = null;
}

/** The tiles that are wrong, and the reason. Only where a tile is to blame is it red alone. */
function whatIsWrong(why: string, drawn: number[]): [tiles: number[], says: string] {
  const { roads } = game.town.state;
  const first = why === FIELD_WORDS.taken ? drawn.find((one) => standsAt(one)) : undefined;
  if (first !== undefined) return [[first], words.inWay(standsAt(first))];
  const streets = why === FIELD_WORDS.under ? drawn.filter((one) => roads[one]) : [];
  return [streets.length ? streets : drawn, why];
}
/** What the digger meets on this tile, by its name. Empty on clear ground. */
function standsAt(tile: number): string {
  const { town } = game;
  const b = town.bld(town.buildingAt[tile]);
  if (b) return `${words.the} ${inSentence(b.kind)}`;
  const { terrain } = town.map;
  if (terrain[tile] === TERRAIN.wood) return words.trees;
  if (terrain[tile] === TERRAIN.rock || terrain[tile] === TERRAIN.mountain) return words.rock;
  if (cutAt(town, tile)) return words.ditch;
  return pieceAt(town, tile) ? words.garden : '';
}

let known = { town: undefined as unknown, revision: -1, tiles: [] as number[] };
/** A white line for each field that a short ditch would help. The search looks once at each change of the town. */
function goodDitches() {
  const { town } = game;
  if (known.town !== town || known.revision !== town.revision)
    known = { town, revision: town.revision, tiles: ditchesFor(town).flatMap(({ tiles }) => tiles) };
  return known.tiles.length ? known.tiles : undefined;
}

/** The pointer is over this tile, perhaps in a drag that began at "from". Gives the words for the pointer. */
export function lookDitch(tile: number, from?: number, alongX?: boolean): { words: string; isBad: boolean } {
  const { town, view } = game;
  const { hints } = view;
  const drawn = from === undefined ? [tile] : elbow(from, tile, alongX);
  const quote = previewDitch(town, drawn);
  // Before the drag a wrong place is no mistake: he is on his way to the water.
  if (from === undefined && quote.why) {
    dropDitch();
    hints.refused = [tile];
    hints.better = goodDitches();
    return { words: cutAt(town, tile) ? '' : words.begin, isBad: false };
  }
  if (!quote.line) {
    dropDitch();
    const [wrongs, says] = whatIsWrong(quote.why, drawn);
    hints.closes = wrongs;
    const bad = quote.why === FIELD_WORDS.taken ? drawn.filter(standsAt) : wrongs;
    hints.footprint = { tiles: drawn, bad: bad.length ? bad : wrongs };
    return { words: says, isBad: true };
  }
  game.ditch = { drawn, plan: quote, isPinned: false };
  show();
  return { words: '', isBad: false };
}

function show() {
  const { hints } = game.view;
  const { ditch } = game;
  if (!ditch?.plan.line) return;
  const { drawn, plan } = ditch;
  const { planks, wet, marsh, gains, loses, why } = plan;
  const line = ditch.plan.line;
  // Only the new part: the rest of the ditch lies there already.
  const fresh = new Set(drawn);
  const tiles = line.tiles.filter((one) => fresh.has(one));
  const first = line.tiles.indexOf(tiles[0]);
  if (!tiles.length) hints.ready = drawn;
  hints.ditch = {
    line: { source: line.tiles[first - 1] ?? line.source, tiles, outlet: line.outlet },
    planks,
    wet,
    marsh,
    bad: !!why,
  };
  hints.gains = [...gains].flatMap(([id, units]) => (units > 0 ? [{ id, words: words.more(units) }] : []));
  hints.loses = loses.filter((one) => one.loses > 0).map(({ id }) => id);
  hints.alone = [...plan.crops.under, ...plan.crops.alone];
  redrawMarks();
  paintCard(plan);
}

/** The worst thing only. The marks on the map show the others. */
const short = (cost: number) =>
  Math.max(1, Math.ceil(cost - (game.town.state.money - game.town.creditLimit)));
function drowns(tiles: number[]) {
  const { town } = game;
  return (['vine', 'olive'] as const).flatMap((plant) => {
    const n = tiles.filter((tile) => groveAt(town, tile)?.plant === plant).length;
    return n ? [words.drowns(GROVE_TOOL.count(plant, n), n)] : [];
  });
}
function wrong({ why, cost, loses, marsh, crops, drowned }: DitchPreview) {
  // The place is good, and only the coins are missing: then the number helps.
  if (why) return why === FIELD_WORDS.money ? words.short(short(cost)) : why;
  const { under, alone } = crops;
  // What stands there goes with its name and its number, also below the question about a marsh.
  const plants = [
    cropsUnder(under).crops,
    alone.length && FIELD_TOOL.leaves(alone.length, 0),
    ...drowns(drowned),
  ].flatMap((says) => (says ? [says.replace(/\.$/, '')] : []));
  if (marsh.length && !asksAboutMarsh()) plants.unshift(words.marsh(marsh.length));
  if (plants.length) return plants.join('. ');
  if (marsh.length) return '';
  const flocks = loses.filter((one) => one.loses > 0).length;
  return flocks ? words.flocks(flocks) : '';
}
function paintCard(p: DitchPreview) {
  const box = $('crossing');
  const isPinned = asksAboutMarsh();
  box.hidden = false;
  box.classList.toggle('pinned', isPinned);
  box.setAttribute('aria-label', words.label);
  const bad = wrong(p);
  const hasGain = [...p.gains.values()].some((units) => units > 0);
  const says = isPinned ? words.ask : p.marsh.length && !hasGain ? words.sow : p.says;
  paint(
    box,
    html(
      `<div class="price"><h2>${isPinned ? words.drainThis : words.coins(p.cost)}</h2>`,
      !isPinned && p.planks.length > 0 && `<span class="dim">${words.planks(p.planks.length)}</span>`,
      '</div>',
      `<p>${says}</p>`,
      p.wet.length > 0 && !bad && !isPinned && `<p class="dim">${words.greens}</p>`,
      bad && `<p class="warn">${bad}</p>`,
      isPinned &&
        `<button class="main" aria-pressed="true" data-do="drain-marsh">${words.drain(p.cost)}</button>`,
    ),
  );
}

/** The button goes up. True if the ditch is dug, or if the card waits for an answer. */
export function finishDitch(x: number, y: number): boolean {
  const { ditch } = game;
  if (!ditch?.plan.line || ditch.plan.why) return false;
  if (!ditch.plan.marsh.length) return dig();
  ditch.isPinned = true;
  pinCard(x, y);
  show();
  focusChoice();
  return true;
}
function dig() {
  const isDug = !!game.ditch && digDitch(game.town, game.ditch.drawn, true);
  dropDitch();
  if (isDug) play('street');
  game.view.hints = {};
  game.hover = LOOK_AGAIN;
  redrawMarks();
  return isDug;
}

/** Beside the green land, so that the fields on both sides stay in sight. */
const BESIDE = 130;
/** In each picture. */
export function placeDitchCard() {
  const { town, view, ditch } = game;
  if (!ditch) return;
  const { world } = view;
  const { size, height } = town.map;
  const at = (x: number, y: number, tile: number): Point => {
    const [px, py] = project(view, town, x, y, height[tile] * LEVEL);
    return [world.x + px * world.scale.x, world.y + py * world.scale.y];
  };
  const way = ditch.drawn
    .slice(-12)
    .map((tile) => at((tile % size) + 0.5, Math.floor(tile / size) + 0.5, tile));
  // The words above a field weigh more than the ditch: they are why he digs.
  const fields = (view.hints.gains ?? []).flatMap(({ id }) => {
    const b = town.bld(id);
    if (!b) return [];
    const half = BUILDINGS[b.kind].size / 2;
    const middle = at(b.x + half, b.y + half, b.y * size + b.x);
    return Array.from({ length: 4 }, () => middle);
  });
  const points = [...fields, ...way];
  placeCard(points, ditch.isPinned, BESIDE * world.scale.x);
}

/** Escape lets the marsh be, Enter drains it. True if the key was for the card. */
export function ditchKey(e: KeyboardEvent): boolean {
  if (!asksAboutMarsh() || (e.key !== 'Escape' && e.key !== 'Enter')) return false;
  if (e.key === 'Enter') dig();
  else dropDrag();
  e.preventDefault();
  return true;
}
onAction({ 'drain-marsh': dig });

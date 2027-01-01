// Copy: a click takes one more of a building, a drag takes the whole block. Then the block hangs under the pointer, and a
// card beside it says what it costs, what it holds, and only then what is wrong with this place.
import { exactLoads, GOOD_NAMES } from '../data/text';
import { BLOCK, BLOCK_TOOL as words } from '../data/text/blocks';
import { type Block, frameBlock, rectangle, type Site } from '../sim/blockFrame';
import { type BlockPlan, buildBlock, proposeBlock } from '../sim/blocks';
import { type CropCounts, yearOf } from '../sim/fieldWork';
import { tileAt, xyOf } from '../sim/ground';
import type { Kind } from '../sim/types';
import { LEVEL, type Point, project } from '../view/camera';
import { $, html, paint } from './dom';
import { monthsOfFarm, yearHtml } from './farmYear';
import { commands, game, redrawMarks } from './game';
import { riverNote } from './river';
import { play } from './sound';

let block: Block | null = null;
let turns = 0;
let plan: BlockPlan | null = null;
/** The plan is no longer what the player saw: he clicked, and something had changed. */
let hasChanged = false;

export const holdsBlock = () => !!block;
export function clearBlock() {
  block = null;
  plan = null;
  turns = 0;
  hasChanged = false;
  $('block').hidden = true;
}
export function turnBlockInHand() {
  if (!block) return;
  turns = (turns + 1) % 4;
  commands.lookNow();
}

// ---------- the frame ----------
/** "3 homes, a well and a food shop" */
function holds({
  buildings,
  pieces,
  roads,
  fields,
}: Pick<Block, 'buildings' | 'pieces' | 'roads'> & { fields: unknown[] }) {
  const count = new Map<Kind, number>();
  for (const { kind } of buildings) count.set(kind, (count.get(kind) ?? 0) + 1);
  return words.holds(homesFirst(count), pieces.length, roads.length, fields.length);
}
function homesFirst(count: Map<Kind, number>) {
  const isHome = ([kind]: [Kind, number]) => Number(kind === 'plot');
  return [...count].sort((a, b) => isHome(b) - isHome(a) || b[1] - a[1]);
}
/** While the player draws it: a tick on what goes with the block, a cross on what the frame only touches. */
function lookFrame(from: number, tile: number) {
  const { town, view } = game;
  const { width, height, left, top } = rectangle(town, from, tile);
  view.hints.better = Array.from({ length: width * height }, (_, i) =>
    tileAt(town, left + (i % width), top + Math.floor(i / width)),
  );
  const framed = frameBlock(town, from, tile);
  if (!framed) return '';
  view.hints.marks = framed.taken;
  view.hints.loses = framed.leaves;
  return holds(framed) || framed.skipped.map(({ what }) => words.stays(what))[0] || words.frame;
}

/** Gives the words for the pointer. Empty when the card says it all. */
export function lookBlock(tile: number): string {
  const { drag } = game;
  if (block) {
    lookPlan(tile);
    if (!plan) return words.none;
    const isWrong = plan.problem && plan.problem !== BLOCK.empty;
    const here = plan.skipped.find((s) => s.tile === tile) ?? plan.skipped[0];
    const why = isWrong ? plan.problem : (here?.why ?? plan.problem);
    return linesOf(plan).some((line) => line.includes(why)) ? '' : why;
  }
  return drag && drag.from !== tile ? lookFrame(drag.from, tile) : words.frame;
}

// ---------- the block in the hand ----------
/** The sides of the block after its turns. */
const sidesOf = ({ width, height }: Block) => (turns % 2 ? [height, width] : [width, height]);
/** The pointer holds the block in its middle. */
function cornerFor(tile: number) {
  const { town } = game;
  const [x, y] = xyOf(town, tile);
  const [width, height] = sidesOf(block!);
  const { size } = town.map;
  const inMap = (n: number) => Math.max(0, Math.min(size - 1, n));
  return tileAt(town, inMap(x - Math.floor(width / 2)), inMap(y - Math.floor(height / 2)));
}
function lookPlan(tile: number) {
  const { town, view } = game;
  plan = proposeBlock(town, block!, cornerFor(tile), turns);
  if (!plan) {
    view.hints.refused = [tile];
    return;
  }
  const { pieces, roads, problem, buildings, skipped, rounds, lost, dry, hungry } = plan;
  view.hints.design = { pieces, roads, bad: !!problem };
  const isOnMap = (one: { tile?: number }) => one.tile !== undefined && one.tile >= 0;
  const out = skipped.filter(isOnMap);
  const ghosts = out.flatMap(({ kind, tile }) => {
    if (!kind) return [];
    const [x, y] = xyOf(town, tile!);
    return [{ kind, x, y, bad: true }];
  });
  view.hints.sowing = plan.fields.length
    ? {
        sown: new Map(plan.fields.map((field) => [field.tile, field.crop])),
        clears: [],
        refused: [],
        reach: [],
        others: [],
        free: [],
      }
    : undefined;
  view.hints.ghosts = [...buildings.map((site) => ({ ...site, bad: !!problem })), ...ghosts];
  view.hints.walks = rounds;
  view.hints.refused = plan.refused;
  if (
    !view.hints.ghosts.length &&
    !pieces.length &&
    !roads.length &&
    !plan.fields.length &&
    !view.hints.refused.length
  )
    view.hints.refused = [tile];
  view.hints.lacks = [...new Set<Site>([...lost, ...dry, ...hungry])];
  paintCard();
}

/** Only what is wrong, the worst first. Each line has its mark on the map. */
function wrongs(p: BlockPlan) {
  const lines: string[] = [];
  /** All that stays out for the same reason is one line. */
  const out = new Map<string, Map<Kind, number>>();
  for (const { kind, why, tile } of p.skipped) {
    if (!kind || tile === undefined) continue;
    const kinds = out.get(why) ?? new Map<Kind, number>();
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    out.set(why, kinds);
  }
  if (p.lost.length) lines.push(words.lost(p.lost.length));
  for (const [why, kinds] of out) lines.push(words.out(homesFirst(kinds), why));
  if (p.dry.length) lines.push(words.dry(p.dry.length));
  if (p.hungry.length) lines.push(words.hungry(p.hungry.length));
  return lines;
}
/** More lines are a list, and nobody reads it. The marks on the map show all of it. */
const MOST = 3;

/** What is wrong, as the card says it. */
function linesOf(plan: BlockPlan) {
  const { town } = game;
  const { cost, problem } = plan;
  const short = Math.ceil(cost.coins - (town.state.money - town.creditLimit));
  const bad = [hasChanged && words.changed, problem && (short > 0 ? words.short(short) : problem)];
  return [...bad.filter((line): line is string => !!line), ...wrongs(plan)].slice(0, MOST);
}
function paintCard() {
  const box = $('block');
  box.hidden = !plan;
  if (!plan) return;
  const { cost, problem } = plan;
  const goods = (['brick', 'pottery', 'wood'] as const)
    .filter((good) => cost[good])
    .map((good) => `${exactLoads(cost[good])} of ${GOOD_NAMES[good].toLowerCase()}`);
  const lines = linesOf(plan);
  box.classList.toggle('bad', !!problem);
  paint(
    box,
    html(
      `<h2>${words.coins(cost.coins)}<kbd>R</kbd><small>${words.turn}</small></h2>`,
      goods.length > 0 && `<p class="dim">${words.also(goods)}</p>`,
      `<p>${holds(plan)}</p>`,
      riverNote(plan.buildings),
      yearOfBlock(plan),
      lines.length > 0 &&
        `<ul class="wrong">${lines.map((line) => `<li class="warn">${line}</li>`).join('')}</ul>`,
    ),
  );
}

/** One farm shows its twelve months, as it does in the hand. */
function yearOfBlock({ buildings, fields }: BlockPlan) {
  if (buildings.filter(({ kind }) => kind === 'farmhouse').length !== 1 || !fields.length) return '';
  const counts: CropCounts = {};
  for (const { crop } of fields) counts[crop] = (counts[crop] ?? 0) + 1;
  return yearHtml(monthsOfFarm(yearOf(counts, game.town.state.policy.harvest === 'help')));
}

/** The part of the screen on which the block lies. */
function onScreen() {
  const { town, view } = game;
  const [x, y] = xyOf(town, plan!.at);
  const [width, height] = sidesOf(block!);
  const { size } = town.map;
  const up = town.map.height[plan!.at] * LEVEL;
  const points = [
    [x, y],
    [x + width, y],
    [x, y + height],
    [x + width, y + height],
  ].map(([a, b]): Point => project(view, town, Math.min(a, size), Math.min(b, size), up));
  const { x: dx, y: dy, scale } = view.world;
  const xs = points.map(([px]) => dx + px * scale.x);
  const ys = points.map(([, py]) => dy + py * scale.y);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys) - ROOFS * scale.y,
    bottom: Math.max(...ys),
  };
}
/** The homes of the block rise so many pixels above their ground. */
const ROOFS = 50;
const BESIDE = 16;
/** In each picture. The card stands beside the block, on the side with room for it, and it keeps that side while it can. */
let side = 0;
export function placeBlockCard() {
  if (!plan || !block) return;
  const box = $('block');
  const { offsetWidth: w, offsetHeight: h } = box;
  const { left, right, top, bottom } = onScreen();
  const room = {
    left: 8,
    right: $('tools').getBoundingClientRect().left - 8,
    top: $('bar').getBoundingClientRect().bottom + 8,
    bottom: $('plans').getBoundingClientRect().top - 8,
  };
  const middle = (top + bottom) / 2 - h / 2;
  const centre = (left + right) / 2 - w / 2;
  const places: Point[] = [
    [right + BESIDE, middle],
    [left - BESIDE - w, middle],
    [centre, bottom + BESIDE],
    [centre, top - BESIDE - h],
  ];
  const fit = ([x, y]: Point): Point => [
    Math.max(room.left, Math.min(room.right - w, x)),
    Math.max(room.top, Math.min(room.bottom - h, y)),
  ];
  /** So much of the block lies under the card there. */
  const hidden = (one: Point) => {
    const [x, y] = fit(one);
    const wide = Math.min(x + w, right) - Math.max(x, left);
    const high = Math.min(y + h, bottom) - Math.max(y, top);
    return Math.max(0, wide) * Math.max(0, high);
  };
  if (hidden(places[side]) > 0) side = places.map(hidden).reduce((a, n, i, all) => (n < all[a] ? i : a), 0);
  const [x, y] = fit(places[side]);
  box.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
}
/** The pointer left the map. */
export function hideBlockCard() {
  plan = null;
  $('block').hidden = true;
}

/** Time goes on while the player looks: coins come, and somebody else takes the water. */
let looked = '';
export function refreshBlockCard() {
  if (!plan) return;
  const { town } = game;
  const now = [town.revision, Math.floor(town.state.money), Math.floor(town.state.tick / 40)].join();
  if (now === looked) return;
  looked = now;
  commands.lookNow();
}

// ---------- the click ----------
/** The button goes up after a drag, or on the block in the hand. Gives a reason if nothing came of it. */
export function finishBlock(from: number, tile: number, repeat: boolean): string {
  if (tile < 0) return '';
  const { town } = game;
  if (!block) {
    const framed = frameBlock(town, from, tile);
    if (!framed || !holds(framed))
      return framed?.skipped[0] ? words.stays(framed.skipped[0].what) : words.none;
    block = framed;
  } else if (plan && !plan.problem) {
    if (!buildBlock(town, plan)) {
      // The block that he copied may be another one now. What he sees next is what a click would build.
      block = frameBlock(town, block.from, block.to);
      hasChanged = true;
      commands.lookNow();
      hasChanged = false;
      return '';
    }
    play('place');
    if (!repeat) {
      commands.setTool('hand');
      return '';
    }
  }
  commands.lookNow();
  redrawMarks();
  return '';
}

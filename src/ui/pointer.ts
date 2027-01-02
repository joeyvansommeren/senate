// The mouse on the map: what a tool shows before you click, and what it does.

import { box as boxLog } from '../blackbox/box';
import type { BeautyTool } from '../data/beauty';
import { PIECES } from '../data/beauty';
import { FUEL, HALL } from '../data/bigTown';
import { BUILDINGS } from '../data/buildings';
import { sidesOf, sizeOf } from '../data/footprint';
import { isGod, templeHas } from '../data/gods';
import { CAMP, isGreat } from '../data/greatWorks';
import { WATER } from '../data/irrigation';
import { HERDS } from '../data/land';
import { CLEAR_COST, ROUND_MAX_STEPS, STREET_COST } from '../data/rules';
import { TERRAIN } from '../data/terrain';
import {
  BUILDING_NAMES,
  CARD_WORDS,
  CROSSING_TIPS,
  DESIGN_TIPS,
  GOOD_NAMES,
  HOMES_LOSE,
  LAND_NAMES,
  LARGE_TIPS,
  PLACE_PROBLEMS,
  TIPS,
  TROUBLE,
} from '../data/text';
import { FIELD_TOOL } from '../data/text/fields';
import { DITCH_CARD, FIELD_WORDS, TROUGH_TIP } from '../data/text/fieldWater';
import { GIANT_WORDS } from '../data/text/giants';
import { GOD_PLACE } from '../data/text/gods';
import { GREAT_FOR, GREAT_TIPS, GREAT_WORDS } from '../data/text/greatWorks';
import { FISH_WORDS } from '../data/text/shore';
import { TOUCH } from '../data/text/touch';
import { GROVE_TOOL } from '../data/text/vines';
import { removePieceAt } from '../sim/beautyBuildings';
import { border, pieceAt, piecesOf, pieceTiles } from '../sim/beautyLayout';
import { lossByWater } from '../sim/beautyLosses';
import { type Proposal, previewBeauty } from '../sim/beautyPlans';
import { hallPlan, leftForBaths, wantsBaths, waterLeft } from '../sim/bigPlans';
import { canClear } from '../sim/clearing';
import { crossingAt } from '../sim/crossingLine';
import { cropsOn } from '../sim/ditchCrops';
import { buildTrough, ditchCrossings, layPlanks, troughProblem, wetTiles } from '../sim/ditches';
import { cutAt } from '../sim/ditchLine';
import { fieldAt, withoutFarm } from '../sim/fields';
import { nearestBank } from '../sim/fishBanks';
import { bathsBelow, overflowGives, tooLittleForBaths } from '../sim/fountains';
import { giantOf, giantProblem } from '../sim/giants';
import { landingsBelow } from '../sim/gold';
import { treesUnder } from '../sim/greatTrees';
import { peopleFor, servesStakes } from '../sim/greatWorks';
import {
  doorsAt,
  isJoined,
  neighbours,
  type PlaceProblem,
  path,
  placeProblem,
  priceAt,
  tilesIn,
  tilesOf,
  whyNot,
  xyOf,
} from '../sim/ground';
import { groveAt, isPress, plantOf, plantsOf, yearsOf } from '../sim/groves';
import { losersOf, yieldAt } from '../sim/land';
import { closesLastRock } from '../sim/lastRock';
import { landingsInLight } from '../sim/lighthouse';
import { quietPlots } from '../sim/peace';
import { homesOn, planRounds, proposeRound, roundSteps, turnsOnFerry } from '../sim/rounds';
import { ruinAt } from '../sim/ruins';
import { rockAt } from '../sim/stoneLand';
import { keepersOf } from '../sim/stores';
import { streetGaps } from '../sim/streetGaps';
import { homesByHour } from '../sim/sundial';
import type { Town } from '../sim/town';
import { isOak } from '../sim/trees';
import type { Kind, PlaceYield } from '../sim/types';
import { type Point, TILE_Y } from '../view/camera';
import { type Square, squaresOf } from '../view/squares';
import { closed, elbow, firstWay, frontInHand, goodsLost, missingStore, snap } from './aim';
import { clickTower, holdTower, markSprings, pinTower } from './aqueductCard';
import { finishBlock, hideBlockCard, holdsBlock, lookBlock } from './blockTool';
import { closeCard, isMet, knowsCards, meetAt, wantsLesson } from './card';
import { lossSays, placeSays as yieldSays } from './conclusions';
import { clickCrossing, drawOverWater, dropCard as dropCrossing, pinCrossing } from './crossingCard';
import { crossingNote } from './crossingPanel';
import { districtTaken, endPaint, paintDistrict } from './districts';
import { dropDitch, finishDitch, lookDitch } from './ditchTool';
import { $ } from './dom';
import { plotNotes } from './elite';
import { buildFarm, cropsUnder, finishStroke, holdBrush, holdFarm, showLand, takeCrop } from './fieldTool';
import { clearNote, isForWatch, roofSays, ruinNote, savedByGarden, savedByWalk, savedByWater } from './fire';
import { type Drag, dropDrag, game, hideCard, LOOK_AGAIN, redrawMarks, storage } from './game';
import {
  buildPlan,
  comesInRows,
  endsAtWater,
  formOf,
  homesBetter,
  isBeautyTool,
  leftOut,
  planAt,
  planSays,
  sideOf,
  sizeSays,
  staysInHand,
} from './gardens';
import { godNotes } from './gods';
import { goldNotes } from './goldPanel';
import { buildPress, hasRoom, holdPress, isPressKind } from './groveTool';
import { chooseAt, shortNote, showInfo } from './info';
import { ironNotes } from './iron';
import { comfortLost, lossOf } from './losses';
import { moveCard } from './mapCard';
import { finishPaving, laysStone, lookPaving } from './paving';
import { holdWheel, placeWheel } from './pumpPanel';
import { dropQuarry, holdQuarry, placeQuarry } from './quarryCard';
import { reachPreview } from './reach';
import { riverTip } from './river';
import { roundText } from './round';
import { isCalm } from './screens';
import { play } from './sound';
import { pieceNote, placeSays } from './surroundings';
import { dropTheatre, holdTheatre, placeTheatre } from './theatreCard';
import { closeFind, hasTool, isBuilding, kindToCopy, setTool, takePiece } from './tools';
import {
  fingerDown,
  fingerLost,
  fingerMove,
  fingerUp,
  type Hands,
  holdsShade,
  isTouch,
  saysPrice,
  wireTouch,
  wordsAt,
} from './touch';
import { dropFightDrag, fightDown, fightMove, fightUp } from './war/command';
import { buildAt, isWallTool, lookWall } from './war/wallTool';
import { wheelGesture } from './wheel';

/** Pixels that the pointer may move before a click becomes a drag. */
const DRAG_START = 4;
/** Milliseconds on one thing before its note appears. */
const NOTE_DELAY = 220;
const mouse = { x: 0, y: 0, isOnMap: false };
export const pointerOnMap = () => (mouse.isOnMap ? mouse : undefined);
/** Shift was down at the last move. */
let isShift = false;
/** Milliseconds that a finger rests on something to ask it: the same as a right click. */
const LONG_PRESS = 550;
let pressTimer = 0;

// ---------- the note beside the pointer ----------
/** Until then this note stays, whatever the pointer meets. */
let heldUntil = 0;
function showTip(words: string, isBad = false, warning = false) {
  // What goes wrong now is more important than a lesson.
  if (isBad) heldUntil = 0;
  if (performance.now() < heldUntil) return;
  const tip = $('tip');
  tip.hidden = !words;
  tip.textContent = words;
  tip.classList.toggle('bad', isBad);
  tip.classList.toggle('warning', warning && !isBad);
  placeTip();
}
function placeTip() {
  const tip = $('tip');
  const at = wordsAt(tip.offsetWidth, tip.offsetHeight);
  if (at) {
    [tip.style.left, tip.style.top] = at.map((n) => `${Math.round(n)}px`);
    return;
  }
  // The shade of a finger places them itself.
  if (isTouch() && game.tool !== 'hand') return;
  const right = $('tools').getBoundingClientRect().left - 8;
  // Leave the crosses on the far side of the footprint in sight.
  const { hints, world } = game.view;
  const [wide, deep] = hints.ghost ? sidesOf(hints.ghost) : hints.design ? [2, 2] : [0, 0];
  const gap = Math.max(20, (wide + deep - 1) * TILE_Y * world.scale.y + 8);
  const below = mouse.y + gap + tip.offsetHeight < innerHeight - 8;
  tip.style.left = `${Math.max(8, Math.min(mouse.x + 18, right - tip.offsetWidth))}px`;
  tip.style.top = `${below ? mouse.y + gap : mouse.y - (wide ? gap : 12) - tip.offsetHeight}px`;
}

/** Milliseconds for a note that comes only once. */
const TEACH_TIME = 4000;
const KNOWS_SHIFT = 'knows-shift';
/** The second building of one kind in a row, and the tool is gone again: now it helps to know this. */
function teachShift() {
  if (isTouch() || storage.get(KNOWS_SHIFT)) return;
  storage.set(KNOWS_SHIFT, 'yes');
  showTip(TIPS.shift);
  heldUntil = performance.now() + TEACH_TIME;
  // Then the tool in the hand speaks again.
  setTimeout(() => heldUntil && mapMoved(), TEACH_TIME + 20);
}

/** The pointer rests on somebody, or the player just clicked him: he wants to know more. Then one note, once, says how. */
const LOOKS_AT = 900;
let lookTimer = 0;
function teachCards() {
  clearTimeout(lookTimer);
  if (knowsCards()) return;
  lookTimer = window.setTimeout(() => {
    const { tool, drag, view, town } = game;
    if (tool !== 'hand' || drag || !mouse.isOnMap) return;
    const isSomebody = view.chosen.walker !== undefined || !!view.walkerUnder(town, mouse.x, mouse.y);
    if (!isSomebody || !wantsLesson()) return;
    showTip(CARD_WORDS.lesson);
    heldUntil = performance.now() + TEACH_TIME;
    setTimeout(() => heldUntil && mapMoved(), TEACH_TIME + 20);
  }, LOOKS_AT);
}

/** With an empty hand: what is this, and what does it miss? */
let noteTimer = 0;
let noted: number | string | undefined;
function noteUnderPointer() {
  const { town, view } = game;
  // In the plan "Beauty" every place has a word, not only what stands there.
  const tile = view.lens === 'beauty' ? view.tileUnder(town, mouse.x, mouse.y) : -1;
  const b = tile < 0 ? view.buildingUnder(town, mouse.x, mouse.y) : undefined;
  const p = b || tile >= 0 ? undefined : view.pieceUnder(town, mouse.x, mouse.y);
  const line = b || p || tile >= 0 ? undefined : view.crossingUnder(town, mouse.x, mouse.y);
  const ruin = b || tile >= 0 ? undefined : ruinAt(town, view.tileUnder(town, mouse.x, mouse.y));
  const id = (b ?? ruin ?? p ?? line)?.id;
  const what = tile >= 0 ? `tile ${tile}` : id;
  if (what === noted) return;
  noted = what;
  clearTimeout(noteTimer);
  showTip('');
  const isOpen = id !== undefined && (Object.values(view.chosen).includes(id) || isMet(id));
  if (what === undefined || (isOpen && view.lens !== 'safety')) return;
  noteTimer = window.setTimeout(() => {
    if (game.tool !== 'hand' || game.drag) return;
    const now = b && game.town.bld(b.id);
    const isThere = p && piecesOf(game.town).includes(p);
    if (tile >= 0) showTip(placeSays(game.town, tile));
    else if (ruin) showTip(ruinNote(ruin));
    else if (now && view.lens === 'safety') showTip(roofSays(game.town, now));
    else if (line) showTip(crossingNote(line));
    else showTip(now ? shortNote(now) : isThere ? pieceNote(p) : '');
  }, NOTE_DELAY);
}
function forgetNote() {
  clearTimeout(noteTimer);
  noted = undefined;
}

// ---------- what the tool shows ----------
/** For some tools a tile has parts: the garden wall on its border, or the side on which a new wall would stand. */
let part = '';
function partOf(tile: number) {
  const { tool, drag } = game;
  if (tile < 0) return '';
  if (tool === 'remove') return `${wallHere()?.id ?? ''}`;
  const isWall = tool === 'border' && PIECES[formOf(tool)].joins === 'wall';
  return isWall && !drag ? sideOf(pointNow()) : '';
}
/** The garden wall under the pointer. Remove takes it before the home or the street on the same tile. */
function wallHere() {
  const p = game.view.pieceUnder(game.town, mouse.x, mouse.y);
  return p?.across === undefined ? undefined : p;
}
/** The tool changed while the pointer stands still, perhaps with its button down. */
export function lookNow() {
  redrawMarks();
  game.hover = LOOK_AGAIN;
  if (mouse.isOnMap) look(game.view.tileUnder(game.town, mouse.x, mouse.y));
}
/** Milliseconds on the wall between two looks at a hand that rests while the town goes on. */
const RESTS = 500;
/** The town for which the hand gave its last answer. */
let answered = { at: '', when: 0 };
/** A shortcut, Undo or a finished line can change the next offer without moving the mouse. So can the town itself: coins come and
 * go, and somebody may take the place. */
export function refreshHand() {
  const { tool, town, view } = game;
  const isAtRest = !game.drag && mouse.isOnMap && !isCardWaiting() && (!isTouch() || holdsShade());
  if (!isAtRest || ['hand', 'district', 'round', 'remove'].includes(tool)) return;
  const at = `${town.revision} ${Math.floor(town.state.money)}`;
  const isNew = game.hover === LOOK_AGAIN;
  const now = performance.now();
  if (!isNew && (at === answered.at || now - answered.when < RESTS)) return;
  answered = { at, when: now };
  if (isNew) {
    if (!isTouch()) lookNow();
    return;
  }
  const tip = $('tip');
  const old = { hints: view.hints, squares: view.marks.squares, tip: tip.textContent, isHidden: tip.hidden };
  const isBad = !tip.hidden && tip.classList.contains('bad');
  const warning = tip.classList.contains('warning');
  const wasBad = lossSaid ? lossSaid.wasBad : isBad;
  const wasLoss = lossSaid;
  lookNow();
  const isSame =
    wasBad === (!tip.hidden && tip.classList.contains('bad')) &&
    isSameSquares(old.squares, squaresOf(town, view.hints));
  if (!isSame) return;
  // The answer is the same. What the note told about the homes nearby stays, and it is not asked again.
  if (wasLoss) clearTimeout(lossTimer);
  lossSaid = wasLoss;
  view.hints = old.hints;
  showTip(old.isHidden ? '' : old.tip!, isBad, warning);
}
const isSameSquares = (a: ReadonlyMap<number, Square>, b: ReadonlyMap<number, Square>) =>
  a.size === b.size && [...a].every(([tile, state]) => b.get(tile) === state);
/** The pointer is over this tile now. */
function look(tile: number) {
  const now = partOf(tile);
  // The bridge waits for a click, and the ghost of it stays where it is.
  if ((tile === game.hover && now === part) || isCardWaiting()) return;
  clearTimeout(lossTimer);
  lossSaid = undefined;
  game.hover = tile;
  part = now;
  game.view.hints = { over: game.town.buildingAt[tile] };
  redrawMarks();
  const { tool } = game;
  if (tool === 'aqueduct') markSprings();
  if (tool === 'hand') return; // the note about a building looks after itself
  showTip('');
  // Outside the map nothing shows, so nothing may be built when the button goes up.
  if (tile < 0) plan = null;
  if (tile < 0 && game.crossing) dropCrossing();
  if (tile < 0 && game.ditch) dropDitch();
  if (tile < 0 && tool === 'copy') hideBlockCard();
  if (tile < 0 && tool === 'quarry') dropQuarry();
  if (tile < 0 && tool === 'theatre') dropTheatre();
  if (tile < 0) return showTip(PLACE_PROBLEMS.outside, true);
  if (tool === 'copy') showTip(lookBlock(tile));
  else if (tool === 'district') {
    paintDistrict(tile, game.drag?.erase);
    if (districtTaken(tile)) showTip(PLACE_PROBLEMS.district, true);
  } else if (laysStone()) showStone(tile);
  else if (tool === 'street') lookStreet(tile);
  else if (isWallTool(tool)) {
    const { words, isBad } = lookWall(tile);
    showTip(words, isBad);
  } else if (tool === 'ditch') showDitch(tile);
  else if (tool === 'fieldTrough') showTrough(tile);
  else if (tool === 'quarry') showTip(holdQuarry(tile));
  else if (tool === 'field') lookBrush(tile);
  else if (tool === 'theatre') holdTheatre(tile);
  else if (tool === 'pump') {
    const { words, isBad } = holdWheel(tile);
    showTip(words, isBad);
  } else if (tool === 'remove') lookRemove(tile);
  else if (tool === 'round') lookRound(tile);
  else if (isBuilding(tool)) lookBuilding(tool, tile);
  else if (isBeautyTool(tool)) lookGarden(tool, tile);
}

/** The garden, line or piece that a click or the end of this drag would build. */
let plan: Proposal | null = null;
function lookGarden(tool: BeautyTool, tile: number) {
  const { town, drag, view } = game;
  const isStreet = tool === 'avenue';
  plan = planAt(tool, drag?.start ?? pointNow(), tile);
  if (!plan) {
    if (isStreet) view.hints.streets = town.state.roads[tile] ? undefined : [tile];
    if (isStreet && town.state.roads[tile]) view.hints.under = tile;
    showTip(DESIGN_TIPS.line);
    return;
  }
  view.hints.design = { pieces: plan.pieces, roads: plan.roads, bad: !!plan.problem };
  view.hints.refused = leftOut(tool, drag?.from ?? tile, tile, plan);
  // What you placed a moment ago lies under the pointer, and that is no reason for a warning.
  if (plan.problem && drag?.kind !== 'design' && plan.pieces.some((p) => justBuilt.has(placeKey(p)))) {
    plan = null;
    return;
  }
  const safe = savedByGarden(plan);
  view.hints.marks = [...new Set([...homesBetter(plan), ...safe.ids])];
  const says = planSays(plan, drag ? sizeSays(tool, drag.from, tile) : '');
  const { isBad } = says;
  const tiles = plan.pieces.flatMap((p) => (p.across === undefined ? pieceTiles(town, p) : []));
  const words = [safe.words, says.words, plan.report && markHerds(tiles)].filter(Boolean).join('\n');
  const isCut = !!drag && !isBad && endsAtWater(tool, drag.from, tile);
  showTip(isCut ? [words, DESIGN_TIPS.bank].filter(Boolean).join('\n') : words, isBad);
  if (drag?.kind === 'rows' && !drag.asked!.has(tile)) {
    drag.asked!.add(tile);
    boxLog.change(() => buildGarden(tool));
  }
}
/** Where the pieces of the last garden stand: tiles, and borders with a wall. */
let justBuilt = new Set<string>();
const placeKey = ({ tile, across }: { tile: number; across?: number }) =>
  across === undefined ? `${tile}` : `wall ${border(tile, across)}`;
function buildGarden(tool: BeautyTool) {
  if (!buildPlan(plan)) return false;
  const planTiles = plan!.pieces.flatMap((p) => pieceTiles(game.town, p));
  const places = plan!.pieces.flatMap((p) =>
    p.across === undefined ? pieceTiles(game.town, p).map((tile) => placeKey({ tile })) : [placeKey(p)],
  );
  justBuilt = new Set(game.drag?.kind === 'rows' ? [...justBuilt, ...places] : places);
  plan = null;
  game.view.hints = { refused: planTiles };
  redrawMarks();
  game.lastBuilt = tool;
  play('place');
  game.hover = LOOK_AGAIN;
  return true;
}
const pointNow = () => game.view.pointUnder(game.town, mouse.x, mouse.y);

function lookRemove(tile: number) {
  const { town, view } = game;
  const wall = wallHere();
  if (wall) {
    view.hints.wall = wall.id;
    game.asksToRemove = 0;
    return;
  }
  view.hints.remove = tile;
  const id = town.buildingAt[tile];
  if (id !== game.asksToRemove) game.asksToRemove = 0;
  const farm = town.bld(id);
  if (farm?.kind === 'farmhouse' && !farm.site) {
    const { taken, alone } = withoutFarm(town, id);
    view.hints.alone = alone;
    if (alone.length) showTip(FIELD_TOOL.leaves(alone.length, taken.length), true);
  }
  if (farm && isPress(farm) && !farm.site && plantsOf(town, id).length)
    showTip(GROVE_TOOL.leaves(plantsOf(town, id).length), true);
  const grove = groveAt(town, tile);
  if (grove) showTip(GROVE_TOOL.age(grove.plant, yearsOf(town, tile)));
  const temple = town.bld(id);
  if (temple?.god && templeHas(temple, 'roof')) showTip(GOD_PLACE.removes, true);
  const goods = goodsLost(id);
  const question = goods && TIPS.willLose(goods) + (game.asksToRemove ? TIPS.clickAgain : '');
  const line = id ? undefined : crossingAt(town, tile)?.crossing;
  if (question) showTip(question, true);
  else if (line) showTip(CROSSING_TIPS.remove);
  const cut = id || town.state.roads[tile] ? undefined : cutAt(town, tile);
  if (cut) {
    view.hints.closes = cut.line.tiles;
    // Vegetables live from it alone, so he hears that before he clicks.
    const greens = cropsOn(town, cut.line).find((one) => one.crop === 'vegetables');
    showTip(greens ? DITCH_CARD.dries(greens.tiles) : DITCH_CARD.remove);
  }
  const ruin = ruinAt(town, tile);
  if (ruin) showTip(clearNote(ruin));
  const b = town.bld(id);
  if (!line && !ruin && !cut && !growsAt(tile) && !pieceAt(town, tile)) {
    if (b ? town.isFixed(b) : town.map.start.includes(tile)) showTip(PLACE_PROBLEMS.fixed, true);
    else if (!b && !town.state.roads[tile]) {
      if (rockAt(town.map, tile)) return showTip(PLACE_PROBLEMS.rockFace, true);
      if (!canClear(town.map, tile)) return showTip(PLACE_PROBLEMS.nothing, true);
      const short = coinsShort(CLEAR_COST);
      if (short) return showTip(TIPS.short(short), true);
      return showTip(TIPS.clear(CLEAR_COST, town.map.terrain[tile] === TERRAIN.rock, isOak(town, tile)));
    }
  }
  if (!game.drag) lossTimer = window.setTimeout(() => showLoss(tile, question), LOSS_DELAY);
}

/** To find out who loses something the town is tried out on a copy. That takes some milliseconds, so it waits until the
 * pointer rests, and it never happens inside a picture. */
const LOSS_DELAY = 70;
/** The note tells what homes lose. Before that it was good or bad. */
let lossSaid: { wasBad: boolean } | undefined;
let lossTimer = 0;
function showLoss(tile: number, question: string) {
  const { town, view } = game;
  if (game.tool !== 'remove' || game.hover !== tile || game.drag || wallHere()) return;
  const loss = lossOf(town, tile);
  const says = loss && lossSays(loss.homes.length, loss.services, loss.places.length);
  if (!says) return;
  view.hints.loses = [...loss.homes, ...loss.places];
  redrawMarks();
  showTip([question, says].filter(Boolean).join('. '), false, true);
}

/** Shift takes fields away, as it does with the ground of a district. */
function lookBrush(tile: number) {
  const { drag } = game;
  const isStroke = drag?.kind === 'field';
  const { words, isBad } = holdBrush(tile, isStroke ? drag.from : undefined, isStroke ? drag.erase : isShift);
  showTip(words, isBad);
}

function showDitch(tile: number) {
  const { town, drag, view } = game;
  view.hints.wet = [...wetTiles(town)];
  const isDrawn = drag?.kind === 'ditch';
  if (isDrawn) drag.alongX = firstWay(drag.from, tile, drag.alongX);
  const { words, isBad } = lookDitch(tile, isDrawn ? drag.from : undefined, drag?.alongX);
  showTip(words, isBad);
}
/** The free tiles that touch both a ditch and a sheepfold. */
function troughPlaces() {
  const { town } = game;
  const folds = town.state.blds.filter((b) => b.kind === 'sheep');
  const beside = new Set(folds.flatMap((b) => tilesOf(town, b)).flatMap((tile) => neighbours(town, tile)));
  return [...beside].filter((tile) => !troughProblem(town, tile));
}
/** The trough serves the flock that stands against it, so a tick marks that fold. */
function showTrough(tile: number) {
  const { town, view } = game;
  const why = troughProblem(town, tile);
  if (why) view.hints.refused = [tile];
  else view.hints.ready = [tile];
  const good = troughPlaces();
  view.hints.better = good;
  if (why) {
    const isOnWay = why === FIELD_WORDS.trough;
    showTip(isOnWay ? (good.length ? TROUGH_TIP.begin : TROUGH_TIP.none) : why, !isOnWay);
    return;
  }
  const folds = neighbours(town, tile)
    .map((next) => town.bld(town.buildingAt[next]))
    .filter((b) => b?.kind === 'sheep');
  view.hints.better = [...new Set([...good, tile])];
  const { crops } = cropsUnder([tile]);
  if (crops) {
    view.hints.alone = [tile];
    showTip(crops, false, true);
    return;
  }
  view.hints.marks = folds.map((b) => b!.id);
  showTip(
    folds.length ? TROUGH_TIP.helps(WATER.trough, WATER.meadow, HERDS.sheep.tiles) : TROUGH_TIP.alone,
    !folds.length,
  );
}
/** The same for something new: before he pays, the note says what it takes from the homes nearby. "says" is in the note already. */
function askPrice(tile: number, says: string, build: (copy: Town) => unknown) {
  const { town, tool } = game;
  if (!town.state.freePlay) return;
  lossTimer = window.setTimeout(() => {
    if (game.tool !== tool || game.town !== town || game.hover !== tile || !mouse.isOnMap || isCardWaiting())
      return;
    const lost = comfortLost(town, build);
    if (!lost) return;
    const { hints } = game.view;
    hints.loses = [...(hints.loses ?? []), ...lost.homes];
    redrawMarks();
    const tip = $('tip');
    lossSaid = { wasBad: !tip.hidden && tip.classList.contains('bad') };
    showTip([says, HOMES_LOSE[lost.what](lost.homes.length)].filter(Boolean).join('. '), false, true);
  }, LOSS_DELAY);
}

function showStone(tile: number) {
  const { words, isBad } = lookPaving(tile, game.drag?.kind === 'street' ? game.drag.from : undefined);
  showTip(words, isBad);
}

/** So many tiles more than the straight line are a long way round. */
const LONG_WAY = 4;
function lookStreet(tile: number) {
  const { town, drag, view } = game;
  // A street that is there already is a good place to begin, not a mistake.
  if (!drag && town.state.roads[tile]) {
    view.hints.under = tile;
    return;
  }
  const isDrawn = drag?.kind === 'street';
  if (isDrawn) drag.alongX = firstWay(drag.from, tile, drag.alongX);
  const tiles = isDrawn ? elbow(drag.from, tile, drag.alongX) : [tile];
  view.hints.streets = tiles;
  if (isDrawn && tiles.some((one) => cutAt(town, one))) {
    if (game.crossing) dropCrossing();
    const { why, cost, planks } = ditchCrossings(town, tiles);
    if (why || !planks.length) view.hints.refused = tiles;
    else view.hints.ready = planks;
    showTip(why || DITCH_CARD.over(cost), !!why);
    return;
  }
  const note = isDrawn && drawOverWater(drag, tile, tiles);
  if (note !== false) {
    showTip(note);
    return;
  }
  const { free, gaps, better, ways, reason } = streetGaps(town, tiles);
  const count = free.length;
  const short = count ? coinsShort((drag ? count : 1) * STREET_COST) : 0;
  const herds = markHerds(tiles, true);
  if (short) showTip(TIPS.short(short), true);
  else if (reason) {
    // To clear a tree is often shorter than to walk around it.
    const isWay = better.length > 0 && better.length - gaps.length < LONG_WAY;
    const clears = gaps.every((gap) => canClear(town.map, gap));
    showTip(isWay ? TIPS.detour(reason) : clears ? TIPS.clearFirst(reason) : reason, true);
    if (isWay) view.hints.ways = ways;
  } else {
    const { crops, lost } = cropsUnder(tiles);
    if (lost.length) view.hints.alone = lost;
    const rock = closesLastRock(town, tiles) && GREAT_TIPS.lastRock;
    const says = [drag && TIPS.streets(count, count * STREET_COST), crops, herds, rock]
      .filter(Boolean)
      .join('. ');
    if (says) showTip(says, false, !!crops || !!herds || !!rock);
    if (count) askPrice(tile, says, (copy) => copy.pave(tiles));
  }
}

function lookRound(tile: number) {
  const { town, drag } = game;
  if (drag?.walk) {
    if (!town.state.roads[tile]) return showTip(TIPS.startOnStreet, true);
    if (drag.walk.at(-1) !== tile) return showTip(PLACE_PROBLEMS.unlinked, true);
    const round = closed(drag.walk);
    if (!round) return;
    const tooLong = roundSteps(town, round) > ROUND_MAX_STEPS;
    const problem = tooLong ? TIPS.tooLong : turnsOnFerry(town, round) ? TIPS.halfFerry : '';
    showRound(round, !!problem);
    showTip(problem || roundText(round) + safeOnRound(round), !!problem);
    return;
  }
  if (!town.state.roads[tile]) {
    showTip(game.redraw === null ? TIPS.startOnStreet : TIPS.dragNewLine);
    return;
  }
  const here = town.state.beats.filter((beat) => beat.tiles.includes(tile));
  if (here.length) {
    showTip(TIPS.roundsHere(here.map((beat) => town.state.beats.indexOf(beat) + 1)));
    return;
  }
  const round = proposeRound(town, tile);
  showRound(round);
  showTip(roundText(round) + safeOnRound(round) + TIPS.accept);
}
/** If the watch would take this round: the roofs that it makes safe. */
function safeOnRound(round: number[]) {
  const { words } = isForWatch(round) ? savedByWalk(round) : { words: '' };
  return words && `. ${words}`;
}
function showRound(round: number[], isBad?: boolean) {
  const { hints } = game.view;
  hints.round = round;
  hints.roundBad = isBad;
  hints.marks = [...homesOn(game.town, round)];
}

/** So many coins more, and you can buy it. */
const coinsShort = (cost: number) =>
  Math.max(0, Math.ceil(cost - (game.town.state.money - game.town.creditLimit)));

/** Lights up the herds that would lose meadow on these tiles, and says so. */
function markHerds(tiles: number[], isStreet = false) {
  const { town, view } = game;
  const herds = losersOf(town, tiles, isStreet);
  if (!herds.length) return '';
  view.hints.loses = herds.map(({ id }) => id);
  const [most] = [...herds].sort((a, b) => b.loses - a.loses);
  return TIPS.herdLoses(BUILDING_NAMES[town.bld(most.id)!.kind], most.tiles);
}
function placeNote(kind: Kind, x: number, y: number, { good, units, shares, store }: PlaceYield) {
  const { town } = game;
  const nameOfPlace = (id: number) => BUILDING_NAMES[town.bld(id)!.kind];
  const keepers = keepersOf(good);
  const joined = isJoined(town, [town.map.gate], doorsAt(town, x, y, BUILDINGS[kind].size));
  const missing = !joined
    ? TROUBLE.gate
    : town.state.blds.some((b) => keepers.includes(b.kind))
      ? TIPS.noDelivery
      : undefined;
  return yieldSays({
    good: GOOD_NAMES[good],
    units,
    land: LAND_NAMES[kind],
    shares: shares.map(({ id, tiles, loses }) => ({ name: nameOfPlace(id), tiles, loses: loses > 0 })),
    store:
      store && joined
        ? { name: nameOfPlace(store.id), steps: store.steps }
        : { name: BUILDING_NAMES[keepers[0]], missing },
  });
}

/** The most recent building, to open its panel. */
let placed = 0;

/** A landing cannot stand here because of the land or the water, so another place helps. */
const WRONG_WATER: PlaceProblem[] = ['bank', 'fish', 'terrain', 'pool', 'stream'];

function lookBuilding(kind: Kind, tile: number) {
  const { town, drag, view } = game;

  const { hints } = view;
  const { size, water, reach, rounds } = BUILDINGS[kind];
  const { x, y, problem } = snap(kind, tile);
  if (kind === 'aqueduct' && holdTower(x, y, problem)) return;
  const front = frontInHand(kind);
  hints.ghost = { kind, x, y, bad: !!problem, ...(front && { front }) };
  hideCard();
  if (kind === 'farmhouse' && !problem) return holdFarm(x, y);
  if (isPressKind(kind) && !problem) return holdPress(kind, x, y);
  hints.reach = !!water;
  if (problem) {
    const isPoor = problem === 'money';
    const why = isPoor ? TIPS.short(coinsShort(BUILDINGS[kind].cost)) : whyNot(town, kind, x, y, front);
    const bank = kind === 'landing' && WRONG_WATER.includes(problem) ? nearestBank(town, x, y) : undefined;
    if (bank) hints.better = tilesIn(town, ...xyOf(town, bank.tile), size);
    showTip(bank ? FISH_WORDS.nearest(why, bank.tiles) : why, true);
    return;
  }
  const notes: string[] = [];
  const price = saysPrice() && $('crossing').hidden ? priceAt(town, kind, x, y) : 0;
  if (price) notes.push(TIPS.coins(price));
  if (reach) {
    const { near, homes, words } = reachPreview(town, kind, x, y, front);
    hints.near = near;
    hints.marks = [...homes];
    notes.push(words);
    if (kind === 'largeBaths') notes.push(...bathNotes(homes));
    const safe = kind === 'fountain' ? savedByWater(x, y) : undefined;
    if (safe?.words) notes.push(safe.words);
    const left = kind === 'fountain' ? leftForBaths(town, x, y) : undefined;
    if (left !== undefined) notes.push(LARGE_TIPS.noBaths(left));
  }
  if (isGod(kind)) {
    // Why it is only half stands first, and then what that is worth here.
    showTip(godNotes(kind, x, y));
    return;
  }
  if (kind === 'elite') {
    const { homes, notes: says } = plotNotes(x, y);
    hints.marks = homes;
    notes.push(...says);
  }
  if (kind === 'marketHall') notes.push(...hallNotes(x, y));
  else if (rounds) {
    const { beats, fresh } = planRounds(town, kind, x, y);
    const walks = fresh ? [fresh] : beats.map((beat) => beat.tiles);
    const homes = homesOn(town, walks.flat());
    hints.round = walks[0];
    hints.marks = [...homes];
    notes.push(fresh ? TIPS.newRound + roundText(fresh) : TIPS.homesOnRounds(homes.size, beats.length));
    const safe = kind === 'watch' ? savedByWalk(walks.flat()) : undefined;
    if (safe?.words) {
      hints.marks = safe.ids;
      notes.push(safe.words);
    }
  }
  const gives = town.state.freePlay && yieldAt(town, kind, x, y);
  if (gives) {
    notes.push(placeNote(kind, x, y, gives));
    hints.loses = gives.shares.filter(({ loses }) => loses).map(({ id }) => id);
  } else {
    const herds = markHerds(tilesIn(town, x, y, size));
    if (herds) notes.push(herds);
  }
  if (kind === 'ironworks') notes.push(...ironNotes(x, y));
  if (kind === 'goldWasher') {
    notes.push(...goldNotes({ x, y }));
    hints.loses = landingsBelow(town).map(({ id }) => id);
  }
  // Homes come before gardens: a new fountain may leave the newest basins dry.
  const { dry, homes: poorer } = lossByWater(town, water ?? 0);
  if (dry.length) {
    notes.push(DESIGN_TIPS.dry(dry.length));
    if (poorer.length) notes.push(DESIGN_TIPS.loses(poorer.length));
    hints.loses = [...(hints.loses ?? []), ...poorer];
    hints.closes = dry.flatMap((p) => pieceTiles(town, p));
  }
  if (isGreat(kind)) notes.push(GREAT_FOR[kind].slice(0, -1));
  if (kind === 'peaceAltar') {
    const quiet = quietPlots(town, { x, y, kind });
    hints.marks = quiet.map(({ id }) => id);
    notes.push(GREAT_TIPS.quiet(quiet.length));
  }
  if (kind === 'fountainWall') {
    hints.marks = bathsBelow(town, { kind, x, y }).map(({ id }) => id);
    const left = tooLittleForBaths(town, { kind, x, y });
    if (left !== undefined) notes.push(GREAT_WORDS.bathDry(left));
    notes.push(GREAT_TIPS.overflow(overflowGives(town, { kind, x, y })));
  }
  if (kind === 'greatSundial') notes.push(GREAT_TIPS.bathers(homesByHour(town).length));
  if (kind === 'lighthouse') {
    const near = landingsInLight(town, x, y);
    hints.marks = near.map(({ id }) => id);
    notes.push(GREAT_TIPS.boats(near.length));
  }
  const giant = giantOf(kind);
  if (giant) {
    const isFree = !giantProblem(town, { x, y, kind, front: frontInHand(kind) });
    notes.push((isFree ? GIANT_WORDS.fits : GIANT_WORDS.fitsNot)(BUILDING_NAMES[giant]));
  }
  if (isGreat(kind)) notes.push(GREAT_TIPS.free, GREAT_TIPS.from(peopleFor(town, { kind })));
  const trees = isGreat(kind) ? treesUnder(town, { kind, x, y, front: frontInHand(kind) }).length : 0;
  if (trees) notes.push(GREAT_TIPS.trees(trees));
  if (closesLastRock(town, tilesIn(town, x, y, sizeOf({ kind, front })))) notes.push(GREAT_TIPS.lastRock);
  if (kind === 'camp') notes.push(servesStakes(town, x, y) ? GREAT_TIPS.camp(CAMP.reach) : GREAT_TIPS.far);
  // A missing store can wait. The price on low ground must be visible before the click.
  const lacks = missingStore(kind, x, y);
  const river = riverTip([{ kind, x, y }]);
  const tip = [lacks || notes.join('. '), river].filter(Boolean).join('. ');
  if (tip) showTip(tip, false, !!lacks || poorer.length > 0 || !!river);
  // Less water has said it already.
  if (!drag && !poorer.length) askPrice(tile, tip, (copy) => copy.place(kind, x, y));
  // Once for each tile, so that a click on the street does not fill both sides.
  if (drag?.asked && !drag.asked.has(tile)) {
    drag.asked.add(tile);
    if (boxLog.change(() => build(kind, tile))) look(tile);
  }
}

const isCardWaiting = () => !!(game.crossing?.isPinned || game.aqueduct?.isPinned || game.ditch?.isPinned);

/** A finished hall here: the homes that it reaches, and the small shops that can go then. */
function hallNotes(x: number, y: number): string[] {
  const { town, view } = game;
  const { hints } = view;
  const plan = hallPlan(town, x, y);
  const last = HALL.at(-1)!;
  if (!plan.rounds.length) return [LARGE_TIPS.noRound(last.reach)];
  hints.rounds = town.state.beats.filter(({ id }) => plan.rounds.includes(id)).map(({ tiles }) => tiles);
  hints.marks = plan.homes;
  hints.spares = plan.shops.map(({ id }) => id);
  const { reach } = HALL[1];
  return [
    LARGE_TIPS.hall(plan.homes.length, plan.rounds.length),
    ...(plan.shops.length ? [LARGE_TIPS.shops(plan.shops.length, plan.hands, last.hands)] : []),
    ...(plan.far! > reach ? [LARGE_TIPS.far(reach, plan.far!)] : []),
  ];
}
function bathNotes(homes: ReadonlySet<number>): string[] {
  const { town } = game;
  const wants = [...homes].filter((id) => wantsBaths(town, town.bld(id)!)).length;
  return [
    LARGE_TIPS.bathers(wants),
    LARGE_TIPS.water(BUILDINGS.largeBaths.water!, waterLeft(town)),
    LARGE_TIPS.wood(FUEL.largeBaths),
  ];
}

/** True if it stands there now. */
function build(kind: Kind, tile: number) {
  if (kind === 'quarry' || kind === 'theatre') {
    if (kind === 'quarry') holdQuarry(tile);
    else holdTheatre(tile);
    placed = kind === 'quarry' ? placeQuarry() : placeTheatre();
    if (placed) wasBuilt(kind);
    return placed > 0;
  }
  if (kind === 'pump') {
    placed = placeWheel(tile);
    if (placed) wasBuilt(kind);
    return placed > 0;
  }
  const { x, y, problem } = snap(kind, tile);
  if (problem) return false;
  placed =
    kind === 'farmhouse'
      ? buildFarm(x, y)
      : isPressKind(kind)
        ? buildPress(kind, x, y)
        : (game.town.place(kind, x, y, undefined, frontInHand(kind))?.id ?? 0);
  if (!placed) return false;
  wasBuilt(kind);
  return true;
}
function wasBuilt(kind: Kind) {
  game.lastBuilt = kind;
  play('place');
  game.hover = LOOK_AGAIN;
}

// ---------- the mouse button goes down ----------
function pointerDown(e: PointerEvent) {
  if (isCalm()) return;
  const { town, view, tool } = game;
  if (game.drag || game.smallPointer !== undefined) return; // a second finger
  const tile = moveMouse(e);
  boxLog.note('map', tool, tile);
  closeFind();
  // With one button on a trackpad, Control and a click are the right one.
  const isRight = e.button === 2 || (e.button === 0 && e.ctrlKey);
  if (e.button === 0 && !isRight && (clickCrossing(mouse.x, mouse.y) || clickTower(mouse.x, mouse.y))) return;
  // A click beside the question about the marsh is a no.
  if (game.ditch?.isPinned) return dropDrag();
  forgetNote();
  if (e.pointerId !== NOBODY) view.app.canvas.setPointerCapture(e.pointerId);
  const drag: Drag = {
    kind: 'pan',
    pointer: e.pointerId,
    from: tile,
    x: e.clientX,
    y: e.clientY,
    lastX: e.clientX,
    lastY: e.clientY,
    moved: false,
    rightButton: isRight,
  };
  if (e.button === 1 || isRight || tool === 'hand') {
    game.drag = drag;
    clearTimeout(pressTimer);
    if (!e.button && !isRight) pressTimer = window.setTimeout(() => longPress(drag), LONG_PRESS);
    return;
  }
  if (tile < 0) return;
  if (tool === 'copy') {
    game.drag = { ...drag, kind: 'block' };
    // A click spends only what the last visible proposal offered.
    if (tile === game.hover) return;
  }
  if (tool === 'district') {
    endPaint();
    game.drag = { ...drag, kind: 'district', erase: e.shiftKey };
  }
  if (tool === 'field') game.drag = { ...drag, kind: 'field', erase: e.shiftKey };
  if (isBeautyTool(tool)) {
    const start = pointNow();
    justBuilt.clear();
    if (comesInRows(tool)) {
      town.beginStroke();
      game.drag = { ...drag, kind: 'rows', start, asked: new Set() };
    } else game.drag = { ...drag, kind: 'design', start };
  }
  if (tool === 'street') game.drag = { ...drag, kind: 'street' };
  if (tool === 'ditch') game.drag = { ...drag, kind: 'ditch' };
  if (tool === 'townWall' || tool === 'townFence') game.drag = { ...drag, kind: 'wall' };
  if (tool === 'townGate' || tool === 'townTower') {
    const why = buildAt(tile);
    if (!why) setTool('hand');
    game.hover = LOOK_AGAIN;
    look(tile);
    if (why) showTip(why, true);
    return;
  }
  if (tool === 'fieldTrough' && buildTrough(town, tile)) play('place');
  if (tool === 'round' && town.state.roads[tile]) game.drag = { ...drag, kind: 'round', walk: [tile] };
  if (tool === 'remove') {
    town.beginStroke();
    game.drag = {
      ...drag,
      kind: 'remove',
      onlyWalls: !!wallHere(),
      onlyWild: isWild(tile),
      onlyFields: growsAt(tile),
    };
    clickRemove(tile);
    return;
  }
  if (tool === 'aqueduct') {
    look(tile);
    pinTower(mouse.x, mouse.y);
    return;
  }
  if (isBuilding(tool)) {
    if (tool === 'plot') {
      town.beginStroke();
      game.drag = { ...drag, kind: 'plots', asked: new Set([tile]) };
    }
    const isSecond = game.lastBuilt === tool;
    const isDone = build(tool, tile);
    if (isDone && e.shiftKey) storage.set(KNOWS_SHIFT, 'yes');
    // One building, one click. Shift keeps the tool, and plots always come in rows.
    if (isDone && tool !== 'plot' && !e.shiftKey) {
      // A farmhouse without fields is half a farm, so the brush comes into the hand.
      // And so is a water wheel without a ditch.
      const needsPlants = isPressKind(tool) && hasRoom(placed);
      if (needsPlants) takeCrop(plantOf({ kind: tool }));
      setTool(tool === 'farmhouse' || needsPlants ? 'field' : tool === 'pump' ? 'ditch' : 'hand');
      if (tool === 'farmhouse') {
        showLand(placed);
        return look(game.view.tileUnder(town, mouse.x, mouse.y));
      }
      // A great work begins with a stage, and that is on its panel.
      if (town.bld(placed)?.work) {
        view.chosen = { bld: placed };
        showInfo();
      }
      // One wheel waters a farm, so nobody has to learn how to build many.
      if (isSecond && tool !== 'pump') teachShift();
      return;
    }
  }
  game.hover = LOOK_AGAIN;
  if (game.drag?.kind !== 'round') look(tile);
}
function longPress(drag: Drag) {
  if (game.drag !== drag || drag.moved) return;
  game.drag = null;
  ask(drag.x, drag.y);
}
/** Who or what is this, and what does it say? */
function ask(x: number, y: number) {
  heldUntil = 0;
  showTip('');
  meetAt(x, y);
}
function removeAt(tile: number) {
  const { town } = game;
  const wall = wallHere();
  const isGone = boxLog.change(() =>
    wall ? removePieceAt(town, wall.tile, wall.across) : town.remove(tile),
  );
  if (isGone) boxLog.note('remove', undefined, tile);
  if (isGone) play('remove');
  showInfo();
}
/** A building whose goods would be lost asks for a second click on the same place. */
function clickRemove(tile: number) {
  // The goods are not in the wall.
  const id = wallHere() ? 0 : game.town.buildingAt[tile];
  const goods = goodsLost(id);
  const isSure = !goods || game.asksToRemove === id;
  game.asksToRemove = isSure ? 0 : id;
  if (isSure) removeAt(tile);
  game.hover = LOOK_AGAIN;
  look(tile);
  if (isSure && goods) showTip(TIPS.lost(goods));
}
/** Remembers where the mouse is and gives the tile under it. */
function moveMouse(e: PointerEvent) {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.isOnMap = true;
  game.view.marks.wishes.pointer = mouse;
  return game.view.tileUnder(game.town, e.clientX, e.clientY);
}

// ---------- the mouse moves ----------
function pointerMove(e: PointerEvent) {
  if (game.smallPointer !== undefined || (game.drag && game.drag.pointer !== e.pointerId)) return;
  if (!game.drag && (e.clientX !== mouse.x || e.clientY !== mouse.y)) justBuilt.clear();
  const { view } = game;
  if (isShift !== e.shiftKey) {
    isShift = e.shiftKey;
    if (game.tool === 'field') game.hover = LOOK_AGAIN;
  }
  // The button went up where the page could not see it.
  if (game.drag && !e.buttons) dropDrag();
  const { drag } = game;
  // Nobody can see what lies outside the window, so the drag waits at its last tile.
  if (drag && drag.kind !== 'pan' && !isOnCanvas(e)) return;
  const tile = moveMouse(e);
  if (drag?.kind === 'pan') {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_START) drag.moved = true;
    if (drag.moved) {
      showTip('');
      view.world.position.set(view.world.x + e.clientX - drag.lastX, view.world.y + e.clientY - drag.lastY);
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
    }
    return;
  }
  // A drag goes round a building with goods: it cannot ask.
  if (drag?.kind === 'remove' && tile >= 0 && mayRemove(drag, tile)) removeAt(tile);
  if (drag?.walk && tile >= 0) extendWalk(drag, drag.walk, tile);
  moveCard(mouse.x, mouse.y);
  look(tile);
  if (!drag && game.tool === 'hand') {
    noteUnderPointer();
    teachCards();
  }
  if (!$('tip').hidden) placeTip();
}

/** A crop, a vine or an olive tree. */
const growsAt = (tile: number) => !!fieldAt(game.town, tile) || !!groveAt(game.town, tile);
/** Only a tree or a loose rock stands here. */
function isWild(tile: number) {
  const { town } = game;
  const isBuilt = town.buildingAt[tile] || town.state.roads[tile] || pieceAt(town, tile);
  return !isBuilt && canClear(town.map, tile);
}
function mayRemove({ onlyWalls, onlyWild, onlyFields }: Drag, tile: number) {
  const wall = wallHere();
  if (onlyWalls) return !!wall;
  if (!wall && isWild(tile) !== onlyWild) return false;
  if (!wall && growsAt(tile) !== onlyFields) return false;
  return tile !== game.hover && (!!wall || !goodsLost(game.town.buildingAt[tile]));
}

function isOnCanvas(e: PointerEvent) {
  // A captured drag continues to send canvas events over the controls. Keep the last visible tile.
  return (
    e.clientX >= 0 &&
    e.clientY >= $('bar').getBoundingClientRect().bottom &&
    e.clientX < $('tools').getBoundingClientRect().left &&
    e.clientY < $('plans').getBoundingClientRect().top
  );
}

/** The line of a round follows the streets to the pointer. */
function extendWalk(drag: Drag, walk: number[], tile: number) {
  const { town } = game;
  const end = walk[walk.length - 1];
  if (!town.state.roads[tile] || tile === end) return;
  drag.moved = true;
  const isStepBack = walk.length > 1 && walk.indexOf(tile) === walk.length - 2;
  if (isStepBack) walk.pop();
  else walk.push(...(path(town, end, tile) ?? []));
}

// ---------- the mouse button goes up ----------
function pointerUp(e: PointerEvent) {
  const { town, view, drag } = game;
  if (!drag || drag.pointer !== e.pointerId) return;
  // The button may go up at another place than the last move.
  if (
    ['design', 'block', 'district', 'field', 'street', 'ditch', 'wall'].includes(drag.kind) &&
    isOnCanvas(e)
  )
    look(moveMouse(e));
  game.drag = null;
  town.endStroke();
  if (drag.kind === 'pan') {
    if (drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_START) {
      mapMoved();
      return;
    }
    if (game.crossing || game.ditch || (game.aqueduct?.isPinned && drag.rightButton)) dropDrag();
    else if (drag.rightButton && game.tool !== 'hand') setTool('hand');
    else if (drag.rightButton) ask(e.clientX, e.clientY);
    else {
      showTip('');
      closeCard();
      chooseAt(e.clientX, e.clientY);
      teachCards();
    }
    return;
  }
  if (drag.kind === 'district') return endPaint();
  if (drag.kind === 'field') {
    finishStroke();
    game.hover = LOOK_AGAIN;
    look(view.tileUnder(town, mouse.x, mouse.y));
    return;
  }
  if (drag.kind === 'block') {
    const tile = isOnCanvas(e) ? game.hover : -1;
    // A click without a drag takes one more of what stands there.
    if (!holdsBlock() && tile === drag.from) {
      const under = takeUnder();
      if (!under) look(LOOK_AGAIN);
      return;
    }
    const why = finishBlock(drag.from, tile, e.shiftKey);
    if (why) showTip(why, true);
    return;
  }
  if (drag.kind === 'wall') {
    const tile = isOnCanvas(e) ? view.tileUnder(town, e.clientX, e.clientY) : game.hover;
    game.drag = drag;
    const why = tile < 0 ? PLACE_PROBLEMS.outside : buildAt(tile);
    game.drag = null;
    game.hover = LOOK_AGAIN;
    look(tile);
    if (why) showTip(why, true);
    return;
  }
  if (drag.kind === 'remove' || drag.kind === 'rows') return;
  if (drag.kind === 'design') {
    finishGarden(e.shiftKey);
    return;
  }
  const tile = isOnCanvas(e) ? view.tileUnder(town, e.clientX, e.clientY) : game.hover;
  if (tile < 0 && (drag.kind === 'street' || drag.kind === 'ditch')) return dropDrag();
  if (drag.kind === 'street' && laysStone()) {
    if (finishPaving()) play('street');
    game.hover = LOOK_AGAIN;
    look(tile);
    return;
  }
  if (drag.kind === 'street' && pinCrossing(mouse.x, mouse.y)) return;
  if (drag.kind === 'ditch') {
    if (!finishDitch(mouse.x, mouse.y)) dropDitch();
    if (game.ditch) return;
  }
  const way = drag.kind === 'street' && tile >= 0 ? elbow(drag.from, tile, drag.alongX) : [];
  if (way.some((one) => cutAt(town, one))) {
    if (layPlanks(town, way)) play('street');
  } else if (drag.kind === 'street' && tile >= 0 && town.pave(elbow(drag.from, tile, drag.alongX))) {
    game.lastBuilt = 'street';
    play('street');
  }
  if (drag.walk) {
    if (tile < 0 || !town.state.roads[tile] || (drag.moved && drag.walk.at(-1) !== tile)) {
      showTip(
        tile < 0
          ? PLACE_PROBLEMS.outside
          : town.state.roads[tile]
            ? PLACE_PROBLEMS.unlinked
            : TIPS.startOnStreet,
        true,
      );
      return;
    }
    if (drag.moved) finishRound(drag.walk);
    else clickRound(drag.from);
  }
  game.hover = LOOK_AGAIN;
  look(tile);
}

/** One garden, one drag. Shift keeps the tool, and lines go on like a street. */
function finishGarden(isShift: boolean) {
  const { tool } = game;
  if (!isBeautyTool(tool)) return;
  const isSecond = game.lastBuilt === tool;
  if (!buildGarden(tool)) return look(game.hover);
  if (isShift) storage.set(KNOWS_SHIFT, 'yes');
  if (isShift || staysInHand(tool)) return look(game.view.tileUnder(game.town, mouse.x, mouse.y));
  setTool('hand');
  if (isSecond) teachShift();
}

/** A drawn line becomes a new round, or replaces the one that the player wants to redraw. */
function finishRound(walk: number[]) {
  const { town, view, redraw } = game;
  const round = closed(walk);
  if (!round || roundSteps(town, round) > ROUND_MAX_STEPS) return;
  if (redraw !== null) town.changeBeat(redraw, round);
  const beat = redraw !== null ? town.state.beats.find((b) => b.id === redraw) : town.addBeat(round);
  game.redraw = null;
  if (!beat) return;
  view.chosen = { beat: beat.id };
  showInfo();
}

/** A click opens the round on this street, the next click the next round. Without a round it makes one. */
function clickRound(tile: number) {
  const { town, view } = game;
  const here = town.state.beats.filter((beat) => beat.tiles.includes(tile));
  if (here.length) {
    const now = here.findIndex((beat) => beat.id === view.chosen.beat);
    view.chosen = { beat: here[(now + 1) % here.length].id };
  } else {
    const beat = town.addBeat(proposeRound(town, tile));
    if (beat) view.chosen = { beat: beat.id };
  }
  showInfo();
}

// ---------- the rest ----------
/** C: one more of what lies under the pointer, else of what you chose. On open ground Copy itself comes into the hand, and a
 * drag takes a block. In the story, which has no blocks, it is one more of what you built last. */
export function copyTool() {
  const { town, view } = game;
  if (game.tool === 'copy') return setTool('hand');
  if (!town.rules.blocks) return copyLast();
  if (game.tool === 'hand' && takeUnder()) return;
  const isChosen = view.chosen.bld !== undefined || view.chosen.piece !== undefined;
  if (isChosen) copyLast();
  else setTool('copy');
}
/** Takes the tool of what lies under the pointer. False if nothing is there that can stand twice. */
function takeUnder(): boolean {
  const before = game.tool;
  const { town, view } = game;
  const b = mouse.isOnMap ? view.buildingUnder(town, mouse.x, mouse.y) : undefined;
  const p = mouse.isOnMap && !b ? view.pieceUnder(town, mouse.x, mouse.y) : undefined;
  if (b && hasTool(b.kind)) setTool(b.kind);
  else if (p) takePiece(p.kind);
  return game.tool !== before;
}
function copyLast() {
  const { town, view } = game;
  const b = mouse.isOnMap ? view.buildingUnder(town, mouse.x, mouse.y) : undefined;
  const p = mouse.isOnMap && !b ? view.pieceUnder(town, mouse.x, mouse.y) : undefined;
  if (p) return takePiece(p.kind);
  const tile = mouse.isOnMap && !b ? view.tileUnder(town, mouse.x, mouse.y) : -1;
  // A bridge comes from a street, also while it is closed and has none.
  const isWay = town.state.roads[tile] || crossingAt(town, tile);
  const under = b?.kind ?? (isWay ? 'street' : undefined);
  const tool = under && hasTool(under) ? under : kindToCopy();
  const piece = view.chosen.piece !== undefined && piecesOf(town).find(({ id }) => id === view.chosen.piece);
  if (!under && piece) takePiece(piece.kind);
  else if (tool) setTool(tool);
}

function pointerLeave(e: PointerEvent) {
  if (game.drag && game.drag.pointer !== e.pointerId) return;
  mouse.isOnMap = false;
  game.view.marks.wishes.pointer = undefined;
  if (game.drag || game.crossing || game.ditch?.isPinned || game.aqueduct?.isPinned) return;
  forgetNote();
  game.hover = -1;
  if (game.tool === 'copy') hideBlockCard();
  if (game.tool === 'quarry') dropQuarry();
  if (game.tool === 'theatre') dropTheatre();
  if (game.tool === 'district') return;
  game.view.hints = {};
  if (game.aqueduct || game.ditch) dropDrag();
  if (game.tool === 'aqueduct') markSprings();
  redrawMarks();
  showTip('');
}

/** The system took the mouse away in the middle of a drag. */
function pointerLost(e: Event) {
  fingerLost(e);
  // The capture also ends after each press that went well. Then nothing is in the hand any more.
  dropFightDrag();
  if (game.drag && (!(e instanceof PointerEvent) || e.pointerId === game.drag.pointer)) dropDrag();
}

// ---------- a finger ----------
/** What the mouse would tell here. No finger has its number, so the page never takes it for one. */
const NOBODY = -1;
const asMouse = ([clientX, clientY]: Point, buttons = 1) =>
  ({
    clientX,
    clientY,
    buttons,
    button: 0,
    pointerId: NOBODY,
    ctrlKey: false,
    shiftKey: false,
  }) as PointerEvent;
const asAction = (run: () => void) => boxLog.guard('action', () => boxLog.change(run));

/** What a row would build, until the finger goes up. */
let rowSites: { x: number; y: number }[] = [];
const isRow = (tool: string) =>
  tool === 'plot' || tool === 'remove' || (isBeautyTool(tool) && comesInRows(tool));
function drawRow(path: Point[]) {
  const { town, view, tool } = game;
  const tiles = [...new Set(path.map(([x, y]) => view.tileUnder(town, x, y)))].filter((tile) => tile >= 0);
  [mouse.x, mouse.y] = path.at(-1)!;
  mouse.isOnMap = true;
  view.hints = {};
  redrawMarks();
  if (tool === 'plot') drawPlots(tiles);
  else if (tool === 'remove') {
    const gone = tiles.filter((tile) => isSameKind(tiles[0], tile));
    view.hints.closes = [...new Set(gone.flatMap(tilesGone))];
    showTip(gone.length ? TOUCH.removes(view.hints.closes.length) : '');
  } else if (isBeautyTool(tool)) {
    const pieces: Proposal['pieces'] = [];
    const taken = new Set<number>();
    for (const tile of tiles) {
      const one = planAt(tool, { ...pointNow(), tile }, tile);
      const own = one?.pieces.flatMap((p) => pieceTiles(town, p)) ?? [];
      if (!one || one.problem || own.some((at) => taken.has(at))) continue;
      pieces.push(...one.pieces);
      for (const at of own) taken.add(at);
    }
    view.hints.refused = tiles.filter((tile) => !taken.has(tile));
    plan = pieces.length ? previewBeauty(town, { pieces, roads: [] }) : null;
    if (!plan) return showTip('');
    view.hints.design = { pieces, roads: [], bad: !!plan.problem };
    const { words, isBad } = planSays(plan);
    showTip(words, isBad);
  }
}
/** The same plots as a mouse places on its way, and only those that the coins can pay. */
function drawPlots(tiles: number[]) {
  const { town, view } = game;
  const { size, cost } = BUILDINGS.plot;
  const taken = new Set<number>();
  rowSites = [];
  let isPoor = false;
  for (const tile of tiles) {
    if (taken.has(tile)) continue;
    const [x, y] = xyOf(town, tile);
    const tries = [snap('plot', tile), ...SQUARE.map(([a, b]) => ({ x: x - a, y: y - b }))];
    const site = tries.find(
      (one) =>
        tilesIn(town, one.x, one.y, size).every((at) => !taken.has(at)) &&
        !placeProblem(town, 'plot', one.x, one.y),
    );
    if (!site) continue;
    if (town.state.money - cost * (rowSites.length + 1) < town.creditLimit) {
      isPoor = true;
      break;
    }
    rowSites.push({ x: site.x, y: site.y });
    for (const at of tilesIn(town, site.x, site.y, size)) taken.add(at);
  }
  view.hints.refused = tiles.filter((tile) => !taken.has(tile));
  view.hints.ghosts = rowSites.map((site) => ({ kind: 'plot', ...site, bad: false }));
  const coins = cost * rowSites.length;
  const [last] = rowSites.length ? [] : [tiles.at(-1)];
  if (rowSites.length)
    showTip(
      [TOUCH.plots(rowSites.length, coins), isPoor && TIPS.short(coinsShort(coins + cost))]
        .filter(Boolean)
        .join('. '),
      isPoor,
    );
  else if (isPoor) showTip(TIPS.short(coinsShort(cost)), true);
  else if (last !== undefined) {
    const at = snap('plot', last);
    showTip(whyNot(town, 'plot', at.x, at.y), true);
  }
}
const SQUARE: Point[] = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];
/** Would Remove take this tile in a row that began there? See mayRemove(). */
function isSameKind(first: number, tile: number) {
  const { town } = game;
  if (isWild(first) !== isWild(tile) || growsAt(first) !== growsAt(tile)) return false;
  const isThere =
    town.buildingAt[tile] ||
    town.state.roads[tile] ||
    pieceAt(town, tile) ||
    isWild(tile) ||
    growsAt(tile) ||
    crossingAt(town, tile);
  return !!isThere && !goodsLost(town.buildingAt[tile]);
}
function tilesGone(tile: number) {
  const { town } = game;
  const b = town.bld(town.buildingAt[tile]);
  return b ? tilesOf(town, b) : [tile];
}
function buildRow(path: Point[]) {
  const { town, view, tool } = game;
  const before = town.revision;
  if (tool === 'plot') {
    asAction(() => {
      town.beginStroke();
      for (const { x, y } of rowSites) if (town.place('plot', x, y)) wasBuilt('plot');
      town.endStroke();
    });
    rowSites = [];
  } else if (tool === 'remove') {
    const closes = new Set(view.hints.closes);
    const tiles = [...new Set(path.map(([x, y]) => view.tileUnder(town, x, y)))];
    asAction(() => {
      town.beginStroke();
      for (const tile of tiles)
        if (closes.has(tile) && town.remove(tile)) boxLog.note('remove', undefined, tile);
      town.endStroke();
    });
    if (town.revision !== before) play('remove');
    showInfo();
  } else if (isBeautyTool(tool)) asAction(() => buildGarden(tool));
}
const hands: Hands = {
  press(at) {
    // What he would lose was written beside the shade, so this is his second click.
    const tile = game.view.tileUnder(game.town, ...at);
    if (game.tool === 'remove' && goodsLost(game.town.buildingAt[tile]))
      game.asksToRemove = game.town.buildingAt[tile];
    asAction(() => pointerDown(asMouse(at)));
  },
  move: (at) => pointerMove(asMouse(at)),
  lift: (at) => asAction(() => pointerUp(asMouse(at))),
  hover(at) {
    closeFind();
    const tile = moveMouse(asMouse(at));
    moveCard(...at);
    look(tile);
  },
  leave() {
    mouse.isOnMap = false;
    pointerLeave(asMouse([mouse.x, mouse.y]));
    showTip('');
  },
  isWaiting: isCardWaiting,
  isBusy: () => isCalm() || game.smallPointer !== undefined,
  drawRow,
  buildRow,
  letGo() {
    dropFightDrag();
    dropDrag();
  },
  mapMoved,
  holdsBlock,
};

const gesture = wheelGesture();
function wheel(e: WheelEvent) {
  const { view } = game;
  e.preventDefault();
  const how = gesture(e);
  if (how === 'wheel') view.zoom(e.deltaY < 0 ? 1.5 : 1 / 1.5, e.clientX, e.clientY);
  else if (how === 'pinch') view.zoom(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
  else view.world.position.set(view.world.x - e.deltaX, view.world.y - e.deltaY);
  mapMoved();
}
/** The map moved under a pointer that stands still: what it said belongs to another place now. */
export function mapMoved() {
  const { town, view, tool, drag } = game;
  if (drag || game.crossing || game.ditch?.isPinned || game.aqueduct?.isPinned) return;
  forgetNote();
  showTip('');
  if (!mouse.isOnMap) return;
  game.hover = LOOK_AGAIN;
  look(view.tileUnder(town, mouse.x, mouse.y));
  if (tool === 'hand') noteUnderPointer();
}

export function wirePointer(canvas: HTMLCanvasElement) {
  wireTouch(canvas, hands, isRow);
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onpointerdown = (e) => {
    if (fightDown(e) || fingerDown(e)) return;
    if (game.tool === 'hand') return pointerDown(e);
    boxLog.guard('action', () => boxLog.change(() => pointerDown(e)));
  };
  canvas.onpointermove = (e) => {
    if (!fightMove(e) && !fingerMove(e)) pointerMove(e);
  };
  canvas.onpointerup = (e) => {
    if (fightUp(e) || fingerUp(e)) return;
    if (!game.drag || game.drag.kind === 'pan') return pointerUp(e);
    boxLog.guard('action', () => boxLog.change(() => pointerUp(e)));
  };
  // A finger that goes up leaves too, and its shade stays.
  canvas.onpointerleave = (e) => {
    if (e.pointerType !== 'touch' || game.tool === 'hand') pointerLeave(e);
  };
  canvas.onpointercancel = pointerLost;
  canvas.onlostpointercapture = pointerLost;
  window.addEventListener('blur', pointerLost);
  canvas.addEventListener('wheel', wheel, { passive: false });
}

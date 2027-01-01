// The panel about a building that is not a home: does it work, who works there, what lies there.

import { BREW } from '../data/beer';
import { FUEL } from '../data/bigTown';
import { BRICKS, BRICKS_A_YEAR } from '../data/bricks';
import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import { FARM, FIRING, ROOM } from '../data/goods';
import { PIT } from '../data/rockFields';
import { QUARRY } from '../data/stone';
import {
  ACTIONS,
  BUILDING_NAMES,
  CARTS,
  DEBT_WORDS,
  DEED_LINES,
  dateName,
  FIRE_PANEL,
  GOOD_ICONS,
  GOOD_NAMES,
  LARGE_PANEL,
  loadCount,
  MONTH_NAMES,
  WAITING,
  WORKPLACE,
} from '../data/text';
import { BREW_WORDS } from '../data/text/beer';
import { BRICK_WORDS } from '../data/text/bricks';
import { COIN_WORDS } from '../data/text/coin';
import { FOOD_ROAD } from '../data/text/foodRoad';
import { SILVER_WORDS } from '../data/text/money';
import { PATRON_WORDS } from '../data/text/patron';
import { MARBLE, PAVING_TOOL, QUARRY_PANEL, STONE } from '../data/text/stone';
import { MONTH } from '../data/year';
import { waterFor } from '../sim/aqueduct';
import { burnsWood, isCold } from '../sim/baths';
import { sparedShops } from '../sim/bigPlans';
import { brewYear } from '../sim/brewer';
import { brickWages } from '../sim/bricks';
import { today } from '../sim/calendar';
import { partStruck, wantsMint } from '../sim/coin';
import { walkingLength } from '../sim/crossingLine';
import { floorsServed, loadOf } from '../sim/errands';
import { foodRoad } from '../sim/foodRoad';
import { doorsOf } from '../sim/ground';
import { isPress } from '../sim/groves';
import { fullHerd, herdOf, landYear } from '../sim/land';
import { goodOfYard } from '../sim/marble';
import { hallOf, onSale } from '../sim/market';
import { gangOf, rockLeft, yardLook } from '../sim/pit';
import { hasPits } from '../sim/pitLand';
import { isQuarrySeason, moreStone, quarryBank, quarryRoad } from '../sim/quarry';
import { hasRock, knowsStone } from '../sim/quarryPlan';
import { buildQuietStreet, type Remedy, remedyFor, sendersPast } from '../sim/quiet';
import { isHerd } from '../sim/seasons';
import { mintLacks } from '../sim/silver';
import { isUnneeded, isUnpaid, jobsOf, trouble, winterHelpers } from '../sim/staff';
import { has, hasOrders, refuserOf } from '../sim/stores';
import type { Bld, Good } from '../sim/types';
import { ask } from './ask';
import { clerksHtml } from './clerks';
import { isMintCold, mintHtml, partNow } from './coinPictures';
import { html, onAction } from './dom';
import { moveButton } from './elite';
import { farmHtml, growsOn } from './farmPanel';
import { cropsUnder } from './fieldTool';
import { fireHtml, roofRow } from './fire';
import { commands, game, redrawMarks } from './game';
import { goldChoice, goldRows } from './goldPanel';
import { mark, svg } from './icons';
import { ironHtml } from './iron';
import { loanHtml } from './loan';
import { freeRoom, isInSight, showPlace } from './look';
import { wasSaid } from './notices';
import { ordersHtml, roomRow } from './orders';
import { patronLine } from './patron';
import { goodOf, pressHtml } from './pressPanel';
import { riverRow } from './river';
import { shoreHtml } from './shore';
import { silverHtml, strikesSilver } from './silver';
import { play } from './sound';
import { forgetVisitRefusal, visitHtml } from './visitPanel';

/** Why the last try failed, until another thing is chosen. */
let refused = '';
/** The debt was paid here just now, and the panel says so. */
let isPaid = false;
export const forgetRefusal = () => {
  refused = '';
  forgetVisitRefusal();
  isPaid = false;
};

export function workplaceHtml(b: Bld) {
  const { maxFloors, rounds, jobs, water: takes } = BUILDINGS[b.kind];
  const { town } = game;
  const water = town.rules.bigTown && takes;
  /** A farm needs nobody in winter. */
  const jobsNow = jobsOf(town, b);
  const numbers = b.beats.map((id) => town.state.beats.findIndex((beat) => beat.id === id) + 1);
  const isSite = b.site > 0;
  const herd = herdOf(town, b);
  const year = landYear(town, b);
  // From August to February there is nothing on the field to measure.
  const { month } = today(town);
  const isGrowing = month >= FARM.grows[0] && month <= FARM.cutIn[1];
  const rows = html(
    jobsNow && row(WORKPLACE.hands, WORKPLACE.handsNow(b.staffed ? jobsNow : 0, jobsNow)),
    b.crop?.hands && row(WORKPLACE.extraHands, WORKPLACE.handsNow(b.crop.hands, FARM.extraHands)),
    herd && isHerd(b) && row(WORKPLACE.animals[b.kind], WORKPLACE.handsNow(herd.animals, fullHerd(b.kind))),
    maxFloors && row(WORKPLACE.serves, WORKPLACE.floors(loadOf(town, b.id), floorsServed(town, b))),
    water && row(LARGE_PANEL.takes, LARGE_PANEL.units(waterFor(town, b.kind, b.x, b.y))),
    burnsWood(town, b) && row(LARGE_PANEL.burns, LARGE_PANEL.perMonth(FUEL[b.kind])),
    rounds && row(WORKPLACE.rounds, WORKPLACE.roundsNow(numbers, rounds)),
    b.fire &&
      (b.kind === 'brewhouse'
        ? bar(BREW_WORDS.kettle, 1 - b.fire.ticksLeft / (BREW.takes * MONTH))
        : b.kind === 'brickyard'
          ? bar(BRICK_WORDS.drying, 1 - b.fire.ticksLeft / (BRICKS.takes * MONTH))
          : bar(WORKPLACE.firing, 1 - b.fire.ticksLeft / (FIRING.months * MONTH))),
    roofRow(b),
    riverRow(b),
    b.crop && isGrowing && bar(WORKPLACE.field, b.crop.grown, WORKPLACE.fieldGrown(b.crop.grown)),
    // A store with orders has a line of its own for each good.
    ...quarryRows(b),
    ...brewRows(b),
    ...brickRows(b),
    ...goldRows(b),
    b.kind === 'mint' && wantsMint(town) && bar(COIN_WORDS.panel.strikes, partStruck(town), partNow()),
    ...(b.kind === 'quarry' || b.kind === 'goldWasher'
      ? []
      : hasOrders(town, b)
        ? [roomRow(b)]
        : game.town.rules.goods
            // A farm speaks only about what grows there, or lies there.
            // A mint shows what it waits for, and only then.
            .filter((good) => b.kind !== 'mint' || mintLacks(town, b).length > 0 || !!b.stock[good])
            .filter((good) => !isPress(b) || good === goodOf(b))
            .filter((good) => b.kind !== 'farmhouse' || has(b, good) || growsOn(b).has(good))
            .map((good) => stockRow(b, good))),
  );
  return html(
    `<h1>${BUILDING_NAMES[b.kind]}</h1>`,
    stateLine(b, b.kind === 'patron' ? PATRON_WORDS.supplied : WORKPLACE.works),
    patronLine(b),
    moveButton(b),
    mintHtml(b),
    clerksHtml(b),
    silverHtml(b),
    b.kind === 'watch' && town.rules.fire && `<p>${FIRE_PANEL.firstVisit}</p>`,
    fireHtml(b),
    // It waits only for a month, so it stands above the numbers.
    !isSite && visitHtml(b),
    isSite && progress(1 - b.site / SITE_TICKS[BUILDINGS[b.kind].size]),
    !isSite && (refuserButton(b) || moreStoneButton(b)),
    cartsHtml(b),
    !isSite && b.kind === 'farmhouse' && farmHtml(b),
    !isSite && isPress(b) && pressHtml(b),
    goldChoice(b),
    !isSite && year && `<p>${year}</p>`,
    shoreHtml(b),
    ironHtml(b),
    !isSite && rows && `<dl>${rows}</dl>`,
    !isSite && ordersHtml(b),
    b.kind === 'family' && (town.state.freePlay?.scenario ? loanHtml() : debtHtml()),
    rockButton(b),
    (jobs || b.kind === 'goldWasher') && !isSite && !isMintCold(b) && pauseButton(b),
  );
}

// ---------- the brickyard ----------
const brickRows = (b: Bld) =>
  b.kind !== 'brickyard' || b.site
    ? []
    : [
        row(BRICK_WORDS.year, BRICK_WORDS.upTo(BRICKS_A_YEAR)),
        row(BRICK_WORDS.wages, BRICK_WORDS.coins(brickWages())),
      ];

// ---------- the brewhouse ----------
/** What he costs and brings in a year, before the player sows barley for him. */
function brewRows(b: Bld) {
  if (b.kind !== 'brewhouse' || b.site) return [];
  const { barley, beer, costs, sold, earns } = brewYear(game.town);
  return [
    row(BREW_WORDS.barley, BREW_WORDS.upTo(barley)),
    row(BREW_WORDS.beer, BREW_WORDS.upTo(beer)),
    row(BREW_WORDS.costs, BREW_WORDS.coins(costs)),
    row(BREW_WORDS.sold, BREW_WORDS.pays(sold, earns)),
  ];
}

// ---------- a quarry ----------
/** Who comes to help when the fields rest, and where the blocks go. The line above says what the rock still holds. */
function quarryRows(b: Bld) {
  const { town } = game;
  if (b.kind !== 'quarry' || b.site || !quarryBank(town, b)?.left) return [];
  const helps = isQuarrySeason(today(town).month)
    ? WORKPLACE.handsNow(b.helpers ?? 0, QUARRY.helpers)
    : QUARRY_PANEL.upTo(winterHelpers(town));
  const road = quarryRoad(town, doorsOf(town, b), goodOfYard(town, b));
  return [
    ...pitRows(b),
    row(QUARRY_PANEL.winter, helps),
    road &&
      row(
        QUARRY_PANEL.goes,
        QUARRY_PANEL.store(BUILDING_NAMES[road.place.kind], walkingLength(town, road.way)),
      ),
  ];
}

/** The rock lies in the land: the block that becomes smaller, and the men who cut the next one. */
function pitRows(b: Bld) {
  const { town } = game;
  if (!hasPits(town)) return [];
  const { block } = yardLook(town, b);
  const { dig } = b;
  const gang = gangOf(town, b);
  const { blockIs, blockLeft, gangDoes } = QUARRY_PANEL;
  const where = dig?.cart ? blockIs.cart : dig?.loose === undefined ? blockIs.rock : blockIs.loose;
  return [
    block
      ? bar(QUARRY_PANEL.block, block / PIT.steps, blockLeft(block, PIT.steps))
      : row(QUARRY_PANEL.block, where),
    row(QUARRY_PANEL.gang, gang ? gangDoes(gang.men, gang.does) : QUARRY_PANEL.nobody),
  ];
}
/** The rock can lie some way from the yard. */
function rockButton(b: Bld) {
  const { town } = game;
  if (b.kind !== 'quarry' || b.site || !hasPits(town)) return '';
  const place = b.dig?.tile ?? b.dig?.loose ?? rockLeft(town, b)[0];
  // Who came here with the keyboard keeps the button under his finger. Else his next key would press what follows it.
  const isHeld = !!document.activeElement?.matches('[data-key=rock]:focus-visible');
  return place === undefined || (isInSight(place, freeRoom()) && !isHeld)
    ? ''
    : `<button data-key="rock" data-do="show-place" data-place="${place}">${svg('rockField')}${QUARRY_PANEL.show}</button>`;
}

// ---------- its carts ----------
/** The answer takes some milliseconds, so it stays until the layout changes. */
let answer: { town: unknown; key: string; remedy: Remedy | undefined } | undefined;
function remedyNow(id: number) {
  const { town } = game;
  // Finishing a nearer store changes the route without a change by the player.
  const key = [id, town.revision, town.carts.get(id)].join();
  if (answer?.town !== town || answer.key !== key) answer = { town, key, remedy: remedyFor(town, id) };
  return answer.remedy;
}
/** In the plan of the carts: how many homes they pass, and what makes the street quiet. */
export function cartsHtml(b: Bld) {
  if (game.view.lens !== 'busy') return '';
  const { town, view } = game;
  const homes = sendersPast(town).find(({ id }) => id === b.id)?.homes.length;
  const remedy = homes ? remedyNow(b.id) : undefined;
  propose(remedy?.what === 'street' ? remedy.tiles : undefined);
  if (!homes) return town.carts.has(b.id) ? `<p class="cause">${CARTS.quiet}</p>` : '';
  const has = knowsStone(town);
  // Stone needs no other way for the cart, so it is the answer when nothing shorter exists.
  const nothing = has ? CARTS.pave : hasRock(town) ? CARTS.quarry : CARTS.move;
  const says = remedy ? (remedy.left ? CARTS.left(remedy.left) : '') : nothing;
  const isPoor = remedy?.what === 'street' && town.state.money - remedy.coins < town.creditLimit;
  const { crops } = cropsUnder(remedy?.what === 'street' ? remedy.tiles : []);
  return html(
    `<p class="cause">${[CARTS.passes(homes), says].filter(Boolean).join(' ')}</p>`,
    crops && `<p class="warn">${crops}</p>`,
    remedy?.what === 'street' &&
      `<button class="main" data-do="quiet-street"${isPoor ? ' disabled' : ''}>${svg('street')}${CARTS.street(remedy.coins)}</button>`,
    remedy?.what === 'keeper' &&
      `<button class="main" data-do="quiet-keeper">${svg(remedy.kind)}${CARTS.keeper(BUILDING_NAMES[remedy.kind].toLowerCase())}</button>`,
    has &&
      `<button${remedy ? '' : ' class="main"'} data-do="lay-stone">${svg('stone')}${PAVING_TOOL.take}</button>`,
  );
  function propose(tiles?: number[]) {
    if (view.proposed?.bld === b.id && view.proposed.tiles.join() === tiles?.join()) return;
    if (!tiles && !view.proposed) return;
    view.proposed = tiles && { bld: b.id, tiles };
    redrawMarks();
  }
}

/** The way to the store that refuses what this building makes or needs. The line above says which good it is. */
function refuserButton(b: Bld) {
  const { town } = game;
  const why = ask.waiting(town, b);
  const store = town.rules.goods
    .map((good) => ({ good, store: refuserOf(town, good) }))
    .find((one) => one.store && why === WAITING.refuses(one.store.kind, one.good))?.store;
  return (
    store &&
    `<button class="main" data-do="show-building" data-id="${store.id}">${svg('pin')}${ACTIONS.show}</button>`
  );
}

/** What gives the blocks of a quarry a place: a higher order, the store that refuses them, or a new store. */
function moreStoneButton(b: Bld) {
  const { town } = game;
  const why = b.kind === 'quarry' && ask.waiting(town, b);
  const words = goodOfYard(town, b) === 'marble' ? MARBLE : STONE;
  if (why !== words.store && why !== STONE.full && why !== words.none) return '';
  const more = moreStone(town, b);
  if (more) {
    const { store, order, good } = more;
    return `<button class="main" data-do="order" data-id="${store.id}" data-good="${good}" data-kind="${order.kind}" data-loads="${order.loads}">${svg('stone')}${QUARRY_PANEL.more(order.loads)}</button>`;
  }
  const refuser = why === words.none && refuserOf(town, goodOfYard(town, b));
  if (refuser)
    return `<button class="main" data-do="show-building" data-id="${refuser.id}">${svg('pin')}${ACTIONS.show}</button>`;
  return `<button class="main" data-do="take" data-tool="store">${svg('store')}${ACTIONS.take(BUILDING_NAMES.store)}</button>`;
}

/** One line: a mark and a word. */
export function stateLine(b: Bld, works: string = WORKPLACE.works) {
  if (b.site) return `<p class="state">${WORKPLACE.building}</p>`;
  if (isUnneeded(game.town, b.kind))
    return `<p class="state">${svg('wait', 16)}${WORKPLACE.unneeded(BUILDINGS[b.kind].cost)}</p>`;
  if (b.paused) return `<p class="state">${svg('pause', 16)}${WORKPLACE.paused}</p>`;
  // Something is wrong, or it only waits for its moment: two different marks.
  const trip = foodRoad(game.town, b);
  if (trip && b.staffed && b.beats.length) {
    const { way, place, tiles, stop, short } = trip;
    const { source, distance, limit } = FOOD_ROAD(place.kind, tiles, short);
    return `<div class="state${short ? ' warn' : ''}"><span>${source}</span><button class="link" data-do="show-place" data-place="${way[stop]}">${svg('pin', 16)}${limit ?? distance}</button></div>`;
  }
  if (trouble(game.town, b)) return `<p class="state warn">${trouble(game.town, b)}.</p>`;
  if (isMintCold(b))
    return `<p class="state">${svg('check', 16)}${strikesSilver(b) ? SILVER_WORDS.idle : COIN_WORDS.panel.done}</p>`;
  const waits = ask.waiting(game.town, b);
  if (waits)
    return `<p class="state">${svg('wait', 16)}${isCold(game.town, b) ? `${LARGE_PANEL.cold}. ` : ''}${waits}.${isUnpaid(game.town, b) && !isForGood(b) ? ` ${WORKPLACE.unpaid}` : ''}</p>`;
  return `<p class="state">${svg('check', 16)}${works}</p>`;
}
/** Nothing here ends the wait: the ore is gone, and so are its people. */
const isForGood = (b: Bld) => b.kind === 'ironworks' && !jobsOf(game.town, b);
export const pauseButton = (b: Bld) =>
  `<button data-do="pause" data-id="${b.id}">${svg(b.paused ? 'play' : 'pause')}${b.paused ? WORKPLACE.goOn : WORKPLACE.pause}</button>`;

const row = (name: string, value: string, icon = '') =>
  `<div><dt>${icon && svg(icon)}${name}</dt><dd>${value}</dd></div>`;
export const progress = (part: number) =>
  `<div class="progress"><i style="transform:scaleX(${Math.min(1, Math.max(0, part)).toFixed(3)})"></i></div>`;
const bar = (name: string, part: number, value = '') =>
  `<div class="long"><dt>${name}</dt><dd>${value}</dd>${progress(part)}</div>`;

/** What a hall sells and on which rounds. It goes on while the next stage is built. */
export function hallShop(b: Bld) {
  const { town } = game;
  const numbers = b.beats.map((id) => town.state.beats.findIndex((beat) => beat.id === id) + 1);
  const { sellers, reach, hands } = hallOf(b);
  const spare = sparedShops(town, b);
  return html(
    `<section class="shop"><h2>${LARGE_PANEL.sells} <small>${LARGE_PANEL.steps(reach)}</small></h2><dl>`,
    row(WORKPLACE.hands, WORKPLACE.handsNow(b.staffed ? hands : 0, hands)),
    row(WORKPLACE.rounds, WORKPLACE.roundsNow(numbers, sellers)),
    ...town.rules.goods.filter((good) => onSale(b, good)).map((good) => stockRow(b, good)),
    '</dl>',
    spare.length > 0 &&
      `<p>${LARGE_PANEL.spare(spare.length)}</p><button data-do="show-building" data-id="${spare[0].id}">${svg('pin')}${LARGE_PANEL.show}</button>`,
    '</section>',
  );
}

function stockRow(b: Bld, good: Good) {
  const now = b.stock[good] ?? 0;
  const room = ROOM[b.kind]?.[good];
  if (!now && !room) return '';
  const value = room ? WORKPLACE.stock(loadCount(now), loadCount(room)) : WORKPLACE.sum(loadCount(now));
  return row(GOOD_NAMES[good], value, GOOD_ICONS[good]);
}
// ---------- the old master ----------
export function debtHtml() {
  const { town } = game;
  const debt = town.state.story?.debt;
  if (!debt && isPaid)
    return html(
      `<section class="paid" role="status"><h2>${mark('done')}${DEED_LINES.debt.name}</h2>`,
      `<p>${DEED_LINES.debt.line}</p></section>`,
    );
  if (!debt) return '';
  const now = today(town);
  // Months from now to the day of the debt.
  const at = now.month - 1 + debt.due - town.month();
  const date = dateName(MONTH_NAMES[((at % 12) + 12) % 12], now.year + Math.floor(at / 12));
  const poor = town.state.money < debt.coins;
  return html(
    `<section class="debt"><div><strong>${DEBT_WORDS.name}</strong><span class="dim">${DEBT_WORDS.due(date)}</span></div>`,
    `<button data-do="pay"${poor ? ' disabled' : ''}>${DEBT_WORDS.pay(debt.coins)}</button></section>`,
    refused && `<p class="warn">${refused}</p>`,
  );
}

onAction({
  'quiet-street': () => {
    const { town, view } = game;
    const shown = view.proposed;
    answer = undefined;
    if (shown && buildQuietStreet(town, shown.bld, shown.tiles)) play('street');
    commands.refresh();
  },
  'quiet-keeper': () => {
    const remedy = answer?.remedy;
    if (remedy?.what !== 'keeper') return;
    commands.setTool(remedy.kind);
    showPlace(remedy.tile);
  },
  pay: () => {
    refused = game.town.payDebt();
    isPaid = !refused;
    // The panel says it now, so the wall needs no second notice about it.
    if (isPaid) wasSaid('deed-debt');
    commands.refresh();
  },
  pause: (button) => {
    const b = game.town.bld(Number(button.dataset.id));
    if (b) game.town.pause(b.id, !b.paused);
    commands.refresh();
  },
});

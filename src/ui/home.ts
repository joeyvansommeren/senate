// What a home misses: one cause, and the one thing that you can do about it.

import { BUILDINGS } from '../data/buildings';
import { RETURN } from '../data/episodes/four';
import { familyName, familyOf } from '../data/families';
import { GOD_HOUSES } from '../data/gods';
import {
  BEST_QUALITY,
  FOOD_FOR_NEWCOMERS,
  HANDSOME,
  MAX_FLOORS,
  MEALS,
  PEOPLE_PER_FLOOR,
} from '../data/homes';
import {
  ACTIONS,
  BUILDING_NAMES,
  FAMILY_HOUSE,
  FAMILY_LINES,
  GOOD_NAMES,
  HOME,
  NEED_CAUSES,
  NEED_NAMES,
  PIN,
  QUALITY_NAMES,
  QUIET_BY_STONE,
  REMEMBERS,
  RUIN,
  TABLE,
  WORKPLACE,
} from '../data/text';
import { SUPPER_PLACE } from '../data/text/beer';
import { CIRCUS_WORDS } from '../data/text/circus';
import { ELITE_WORDS } from '../data/text/elite';
import { GREAT_PANEL } from '../data/text/greatWorks';
import { missedTable } from '../data/text/meals';
import { TAX_WORDS } from '../data/text/money';
import { roomLine } from '../data/text/poet';
import { WALK } from '../data/text/shortWalk';
import { WORK_WORDS } from '../data/text/trust';
import { LAMP_WINDOW } from '../data/text/vines';
import { manName, WAR_WORDS } from '../data/text/war';
import { MONTH } from '../data/year';
import { pinFamily } from '../sim/annals';
import { placeAtSupper } from '../sim/beerTables';
import { doorShop, stillHungry } from '../sim/doorShop';
import { isSupperJoy } from '../sim/eliteGift';
import { fullPlace } from '../sim/errands';
import { drinks, isEveningJoy } from '../sim/fountains';
import { doorsOf, stepsAround } from '../sim/ground';
import { tableCause } from '../sim/hawkers';
import { hasNeed, isSettled, missingNeeds, needsOf } from '../sim/homes';
import { lastSupper } from '../sim/lastSupper';
import { isPoetRoom, poetRoad } from '../sim/poet';
import { hasRock, knowsStone } from '../sim/quarryPlan';
import { homesOn } from '../sim/rounds';
import { shortWalks } from '../sim/shortWalk';
import { remembersRace, remembersShow } from '../sim/shows';
import { trouble } from '../sim/staff';
import { moreSteps } from '../sim/sundial';
import { supper } from '../sim/supper';
import { savesOnAll, savesOnRooms } from '../sim/taxes';
import { monthsToWait } from '../sim/trust';
import type { Bld, Kind, Need, ToolName } from '../sim/types';
import { mournedAt } from '../sim/war/book';
import { pensionAt } from '../sim/war/pension';
import { lampWindow } from '../sim/wedding';
import { familyEvent } from '../view/family';
import { bestQuality } from '../view/plans';
import type { Lens } from '../view/view';
import { ask } from './ask';
import { lower, upper } from './conclusions';
import { asText, html, onAction } from './dom';
import { fireHtml, roofRow } from './fire';
import { commands, game } from './game';
import { mark, svg } from './icons';
import { lenderOf } from './loan';
import { riverRow } from './river';
import { homeWants, surroundingsRow } from './surroundings';
import { hasTool, nameOf } from './tools';

export interface Cause {
  text: string;
  /** The tool that helps. */
  tool?: ToolName;
  /** The building where the problem is. */
  show?: number;
  /** The plan that shows it. */
  lens?: Lens;
  /** Nothing to do: it goes well, or it only takes time. */
  isFine?: boolean;
}

/** Who gives it. The first one is the tool that we offer. */
const GIVERS: Partial<Record<Need, Kind[]>> = {
  water: ['well', 'fountain', 'fountainWall'],
  variety: ['food'],
  cloth: ['goods'],
  thirdFood: ['food'],
  newCloth: ['goods'],
  moreWater: ['fountain', 'fountainWall'],
  fountain: ['fountain', 'fountainWall'],
  shrine: ['shrine', 'temple', ...GOD_HOUSES],
  baths: ['baths'],
  food: ['food'],
  bread: ['food'],
  goods: ['goods'],
  repair: ['yard'],
  watch: ['watch'],
};

/** Why this does nothing now, as a sentence. Empty if it works. */
export function problemOf(b: Bld): string {
  const { town } = game;
  if (b.site) return `${WORKPLACE.notReady}.`;
  const why = b.kind === 'plot' ? trouble(town, b) : ask.waiting(town, b);
  return why && `${why}.`;
}

function whyMissing(home: Bld, need: Need): Cause {
  const { town } = game;
  if (need === 'pleasant' || need === 'fine') return { ...homeWants(town, home), lens: 'beauty' };
  if ((need === 'cloth' || need === 'newCloth') && !ask.stockOf(town, 'cloth'))
    return { text: TABLE.noCloth };
  const kinds = GIVERS[need] ?? [];
  const tool = kinds.find((kind) => hasTool(kind)) as ToolName | undefined;
  const near = town.state.blds.filter((b) => kinds.includes(b.kind) && isGiver(b) && serves(b, home));
  if (need === 'quiet' && hasRock(town))
    return { text: QUIET_BY_STONE, tool: knowsStone(town) ? undefined : 'quarry', lens: 'busy' };
  if (!near.length)
    return { text: NEED_CAUSES[need], tool, ...(need === 'quiet' && { lens: 'busy' as const }) };
  for (const b of near) {
    const problem = problemOf(b);
    if (problem) return { text: `${BUILDING_NAMES[b.kind]}: ${lower(problem)}`, show: b.id };
  }
  if (need === 'moreWater') return { text: NEED_CAUSES[need], tool };
  const table = tableCause(town, home, need);
  if (table) return { text: table };
  if (need === 'bread') {
    const bakery = town.state.blds.find((b) => b.kind === 'bakery');
    if (!bakery) return { text: HOME.noBread, tool: hasTool('bakery') ? 'bakery' : undefined };
    return { text: HOME.noBread, show: bakery.id };
  }
  if (BUILDINGS[near[0].kind].rounds) return { text: HOME.onTheWay };
  return { text: HOME.full(BUILDING_NAMES[near[0].kind]), tool };
}

/** The temple is a shrine only when its altar stands. */
const isGiver = (b: Bld) => (!b.work || b.work.done > 0) && drinks(b);

/** Does this place lie near enough, or does its hawker walk past? */
function serves(b: Bld, home: Bld) {
  const { town } = game;
  const { reach = 16, rounds } = BUILDINGS[b.kind];
  if (rounds)
    return town.state.beats.some(
      (beat) => b.beats.includes(beat.id) && homesOn(town, beat.tiles).has(home.id),
    );
  const near = stepsAround(town, doorsOf(town, b), reach + moreSteps(town, b));
  return doorsOf(town, home).some((door) => near.has(door));
}

/** The one thing that matters most for this home now. */
export function causeOf(home: Bld): Cause {
  const { town } = game;
  if (!home.live) {
    const wait = monthsToWait(town, home.id);
    if (wait) return { text: WORK_WORDS.empty(wait) };
    const isWelcome = town.isTest || ask.foodMonths(town) >= FOOD_FOR_NEWCOMERS;
    const problem = problemOf(home);
    return {
      text: problem || (isWelcome ? HOME.familyComes : HOME.noFamily),
      isFine: !problem && isWelcome,
    };
  }
  const hungry = stillHungry(home);
  if (hungry || lastSupper(town, home)) {
    const since = hungry ? `${HOME.hungry(home.hungry)} ` : '';
    const seller = doorShop(town, home);
    if (seller) {
      const { shop, round, units } = seller;
      const name = TABLE.seller(shop.kind === 'marketHall' ? 'marketHall' : 'food', round, units);
      return { text: since + name, show: shop.id };
    }
    if (!home.got.food) {
      const why = whyMissing(home, 'food');
      return { ...why, text: since + why.text };
    }
  }
  if (home.change) return { text: HOME.changing, isFine: true };
  const year = town.state.freePlay?.trust;
  if (year?.warning?.home === home.id && year.winter < MONTH && home.at.water === undefined) {
    const why = whyMissing(home, 'water');
    return why.tool === 'well' ? { ...why, text: WORK_WORDS.well } : why;
  }
  const [lost] = missingNeeds(town, home, home.q);
  if (lost) return whyMissing(home, lost);
  const isHigh = home.floors >= MAX_FLOORS[home.q];
  const full = isHigh ? undefined : fullPlace(town, home);
  if (home.q < bestQuality(town)) {
    const [wanted] = missingNeeds(town, home, home.q + 1);
    if (!wanted) return { text: savesOnAll(town, home) ? TAX_WORDS.homeBetter : HOME.improves, isFine: true };
    const why = whyMissing(home, wanted);
    const fullText = full && HOME.full(BUILDING_NAMES[full.kind]);
    // Two things hold it back: it cannot grow, and it cannot become better.
    if (fullText && fullText !== why.text) return { ...why, text: `${fullText} ${why.text}` };
    // A Comfortable home may stay as it is. No rank waits for it, and nobody has to help.
    return { ...why, ...(home.q >= BEST_QUALITY && { isFine: true }) };
  }
  if (isHigh) return { text: HOME.content, isFine: true };
  const hunger = ask.waitsForFood(town, home);
  if (hunger) return { text: hunger };
  if (savesOnRooms(town, home)) return { text: TAX_WORDS.homeRooms, isFine: true };
  if (!full) return { text: HOME.grows, isFine: true };
  return {
    text: HOME.full(BUILDING_NAMES[full.kind]),
    tool: hasTool(full.kind) ? (full.kind as ToolName) : undefined,
  };
}
export function homeTitle(home: Bld) {
  if (!home.live) return HOME.emptyPlot;
  const family = familyOf(home);
  return family === undefined ? HOME.title(QUALITY_NAMES[home.q]) : FAMILY_HOUSE(familyName(family));
}
/** The next family has the next line. */
const familyLine = (family: number) => FAMILY_LINES[family % FAMILY_LINES.length];

export function homeHtml(home: Bld) {
  const { text, tool, show, lens } = causeOf(home);
  const settled = isSettled(home);
  const event = home.live && familyEvent(game.view, game.town, home);
  const fire = fireHtml(home);
  /** It is built again, and its people sleep in the tents. */
  const isRising = home.live && home.site > 0;
  const isAtHome = home.live && !fire && !isRising;
  const family = familyOf(home);
  const size = HOME.size(home.floors, home.floors * PEOPLE_PER_FLOOR);
  const about = family === undefined ? [size, settled && HOME.settled] : [QUALITY_NAMES[home.q], size];
  const goal = missingNeeds(game.town, home, home.q).length
    ? home.q
    : Math.min(bestQuality(game.town), home.q + 1);
  const title = `<h1>${homeTitle(home)}</h1>`;
  const lost = mournedAt(game.town, home.id);
  const book = game.town.state.freePlay?.scenario;
  const wish = html(
    book?.state === 'open' &&
      game.town.rules.beer &&
      `<p>${SUPPER_PLACE[placeAtSupper(game.town)(home)]}</p>`,
    book?.id === RETURN && book.state === 'open' && `<p>${WALK[shortWalks(game.town)(home)]}</p>`,
    book?.id === 'the-wedding-ladder' &&
      book.state === 'open' &&
      `<p>${LAMP_WINDOW[lampWindow(game.town, home)]}</p>`,
    game.town.rules.theatre &&
      remembersShow(game.town, home) &&
      `<p>${isEveningJoy(home) ? GREAT_PANEL.eveningsAt : isSupperJoy(game.town, home) ? ELITE_WORDS.remembers : REMEMBERS}</p>`,
    remembersRace(game.town, home) && `<p>${CIRCUS_WORDS.remembers}</p>`,
    // His name says more.
    event && !(lost && event === 'mourning') && `<p>${HOME.events[event]}</p>`,
    lenderOf(home) && `<p>${lenderOf(home)}</p>`,
    `<p class="cause">${!event && family !== undefined && text === HOME.content ? familyLine(family) : text}</p>`,
    tool &&
      `<button class="main" data-do="take" data-tool="${tool}">${svg(tool)}${ACTIONS.take(nameOf(tool))}</button>`,
    show !== undefined &&
      `<button class="main" data-do="show-building" data-id="${show}">${svg('pin')}${ACTIONS.show}</button>`,
    lens &&
      `<button${tool ? '' : ' class="main"'} data-do="lens" data-lens="${lens}">${svg('pin')}${ACTIONS.show}</button>`,
  );
  return html(
    isAtHome && family !== undefined
      ? `<div class="house-name">${title}${pinButton(home, family)}</div>`
      : title,
    isPoetRoom(game.town, home) && `<p>${roomLine(poetRoad(game.town))}</p>`,
    home.live && `<p class="dim">${about.filter(Boolean).join('. ')}</p>`,
    lost && `<p>${WAR_WORDS.mourns(asText(manName(lost)))}</p>`,
    pensionAt(game.town, home.id) && `<p>${WAR_WORDS.pension.home}</p>`,
    // Without a roof, or with a hot one, the rest can wait.
    isRising ? `<p class="cause">${RUIN.rises}</p>` : fire || wish,
    isAtHome && details(home, goal, lens),
    isAtHome && needList(home, goal),
  );
}

function pinButton(home: Bld, family: number) {
  const pin = game.town.state.freePlay?.pin;
  const pinned = pin?.family === family;
  const words = pinned ? PIN.remove : pin ? PIN.replace(familyName(pin.family)) : PIN.pin;
  return `<button class="flat icon" data-do="pin-family" data-id="${home.id}" aria-pressed="${pinned}" aria-label="${PIN.name}" title="${words}">${svg('bookmark', 18)}</button>`;
}

onAction({
  'pin-family': (button) => {
    pinFamily(game.town, Number(button.dataset.id));
    commands.refresh();
  },
});

function details(home: Bld, goal: number, lens?: Lens) {
  const { town } = game;
  const missed = lastSupper(town, home);
  const meal = town.rules.meals && !missed ? supper(town, home) : undefined;
  const rows = html(
    // A row of bread under another promise of bread tells the family nothing new.
    home.meals?.some((good) => good !== meal?.dish) && mealRow(home),
    lens !== 'beauty' && goal >= BEST_QUALITY && surroundingsRow(town, home),
    roofRow(home),
    riverRow(home),
  );
  const note = missed && missedTable(missed);
  return html(
    note && `<div class="supper"><strong>${note.count}</strong><p>${note.reason}</p></div>`,
    meal && supperHtml(stillHungry(home) ? { dish: meal.dish } : meal),
    rows && `<dl>${rows}</dl>`,
  );
}

function supperHtml({ dish, need, shop }: ReturnType<typeof supper>) {
  const next = dish === 'grain' ? HOME.porridge : dish && lower(GOOD_NAMES[dish]);
  return html(
    '<div class="supper">',
    `<p>${next ? TABLE.next(next) : TABLE.empty}${need ? ` ${TABLE.short(need.good, need.short)}` : ''}</p>`,
    shop &&
      `<button class="link" data-do="show-building" data-id="${shop.id}">${svg('pin', 14)}${shop.kind === 'marketHall' ? TABLE.hall : TABLE.shop}</button>`,
    '</div>',
  );
}

/** What they ate last, the newest first. */
const mealRow = ({ meals = [] }: Bld) =>
  `<div><dt>${HOME.meals}</dt><dd>${upper(
    // A long table tells its kinds, and not each meal.
    (meals.length > MEALS.kept ? [...new Set([...meals].reverse())] : [...meals].reverse())
      .map((good) => (good === 'grain' ? HOME.porridge : lower(GOOD_NAMES[good])))
      .join(', '),
  )}</dd></div>`;

/** What it needs for the next quality, or for this one if something is lost. */
function needList(home: Bld, goal: number) {
  const { town } = game;
  const head = goal > home.q ? HOME.toBecome : HOME.toStay;
  const needs = needsOf(town).slice(1, goal + 1);
  // The list of a Handsome house would be too long, so all that a Comfortable home has is one row.
  const before =
    goal >= HANDSOME && !missingNeeds(town, home, BEST_QUALITY).length ? needs.splice(0, BEST_QUALITY) : [];
  const first =
    before.length > 0 &&
    `<li class="done">${mark('done')}<span>${HOME.allOf(QUALITY_NAMES[BEST_QUALITY])}</span></li>`;
  const rows = needs.flat().map((need) => {
    const has = hasNeed(town, home, need);
    return `<li class="${has ? 'done' : 'lost'}" title="${has ? HOME.has : HOME.misses}">${mark(has ? 'done' : 'lost')}<span>${NEED_NAMES[need]}</span></li>`;
  });
  return `<section><h2>${head(QUALITY_NAMES[goal])}</h2><ul class="marks">${html(first, ...rows)}</ul></section>`;
}

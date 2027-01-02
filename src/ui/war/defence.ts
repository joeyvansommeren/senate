// The page "Defence": who is on his way and what we say to him, the bands, and the stone with the names. It exists only in a town that
// knows raids.

import { box as boxLog } from '../../blackbox/box';
import { BUILDING_NAMES, MONTH_NAMES, yearName } from '../../data/text';
import { QUARREL_PANEL } from '../../data/text/quarrels';
import { FLEET_WORDS, SAIL_STOPS, SAIL_WORDS } from '../../data/text/ships';
import {
  ANSWER_NEEDS,
  ANSWER_WORDS,
  aimName,
  manName,
  PIECE_NAMES,
  SIGN_NAMES,
  THEIR_NAMES,
  tradeOf,
  UNIT_LINES,
  UNIT_NAMES,
  WALL_PANEL,
  WAR_WORDS,
} from '../../data/text/war';
import { LOTS, PIECES_OF_ARMS, type Piece } from '../../data/war/pieces';
import { QUARREL } from '../../data/war/rules';
import { OUR_UNITS, type OurUnit, type TheirUnit } from '../../data/war/units';
import { SHUT } from '../../data/war/walls';
import { dateAt } from '../../sim/calendar';
import { xyOf } from '../../sim/ground';
import type { Band, Kind, Raid, RaidAnswer } from '../../sim/types';
import { bandProblem, dropBand, formBand, lacksField, mostBands, whatStops } from '../../sim/war/bands';
import { drillLeft, isArmed, isReady, lacksOf, warOf } from '../../sim/war/book';
import { mayServe, setAboard, warShips } from '../../sim/war/fleet';
import { headsOf, oddsAtSea, oddsOf, slipsBy, theirBands } from '../../sim/war/odds';
import { pensionsNow } from '../../sim/war/pension';
import {
  buyRoad,
  canMakePeace,
  needsNow,
  offerPeace,
  type PeaceNeeds,
  priceOfRoad,
  tollAMonth,
} from '../../sim/war/quarrel';
import {
  answerProblem,
  answerRaid,
  chooseField,
  fieldsFor,
  heldGoal,
  isAsked,
  loadsFor,
  monthsToRaid,
  priceOfPeace,
  readyBands,
  talkNeeds,
  triesWall,
  whyNoSail,
} from '../../sim/war/raids';
import { comesBySea } from '../../sim/war/sea';
import { crewed, homesOutside, isClosed, strengthOf, wallsOf, wayIn } from '../../sim/war/walls';
import { asText, html, onAction } from '../dom';
import { commands, game } from '../game';
import { mark, svg } from '../icons';
import { closeLedger, type PageHtml } from '../ledger';
import { forgetWarChange } from './choice';
import { fleetHtml } from './fleet';
import { pensionHtml } from './pension';
import { signHtml } from './signs';

const words = WAR_WORDS.page;
export const hasDefence = () => {
  const book = warOf(game.town);
  return !!book && (isArmed(game.town) || book.stone.length > 0);
};
/** The band whose men the player looks at. */
let open: number | undefined;
export function forgetDefence() {
  open = undefined;
  forgetWarChange();
}

export function defencePage(): PageHtml {
  const { town } = game;
  const book = warOf(town)!;
  const raid = book.coming;
  return {
    says: !isArmed(town)
      ? words.peace
      : raid
        ? isAsked(town, raid)
          ? `${WAR_WORDS.raid.aim(headsOf(raid), aimName(town.bld(raid.aim)?.kind ?? 'store'))}, ${WAR_WORDS.raid.inMonths(monthsToRaid(town, raid))}.`
          : WAR_WORDS.raid.unknown
        : words.quiet,
    body: html(
      quarrelHtml(),
      raid && raidHtml(raid),
      isArmed(town) && bandsHtml(),
      isArmed(town) && fleetHtml(),
      isArmed(town) && armsHtml(),
      isArmed(town) && ringHtml(),
      stoneHtml(),
    ),
  };
}

// ---------- what we say ----------
/** Five for each side: who comes down the road finds a gate, and who comes by water a ship. */
const ANSWERS: Record<'road' | 'water', RaidAnswer[]> = {
  road: ['talk', 'pay', 'go', 'shut', 'give'],
  water: ['talk', 'pay', 'go', 'sail', 'give'],
};
function raidHtml(raid: Raid) {
  const { town } = game;
  const asked = isAsked(town, raid);
  const all = ANSWERS[comesBySea(raid.who) ? 'water' : 'road'];
  const list = asked ? all : all.slice(0, 1);
  return html(
    asked && whoComesHtml(raid),
    `<section class="answers" data-key="answers"><h2>${WAR_WORDS.raid.choose}</h2>`,
    ...list.map((answer) => answerHtml(raid, answer)),
    asked && `<p class="dim">${comesBySea(raid.who) ? WAR_WORDS.raid.saysSea : WAR_WORDS.raid.says}</p>`,
    `<button class="show" data-do="show-building" data-id="${raid.aim}">${svg('pin')}${WAR_WORDS.raid.show}</button>`,
    '</section>',
  );
}
/** Which arms they carry, so that one knows what to form. */
function whoComesHtml(raid: Raid) {
  const counts = new Map<TheirUnit, number>();
  for (const { unit, men = 0 } of theirBands(raid, comesBySea(raid.who)))
    counts.set(unit as TheirUnit, (counts.get(unit as TheirUnit) ?? 0) + men);
  const list = [...counts].map(([unit, men]) => THEIR_NAMES[unit].so(men));
  const brings = (raid.brings ?? []).map((one) =>
    one === 'ladders' ? WAR_WORDS.raid.ladders : THEIR_NAMES[one].so(1),
  );
  return html(
    `<p data-key="theirs"><span class="dim">${WAR_WORDS.raid.theirs}:</span> ${list.join(', ')}</p>`,
    brings.length > 0 &&
      `<p data-key="brings"><span class="dim">${WAR_WORDS.raid.brings}:</span> ${brings.join(', ')}</p>`,
  );
}
function answerHtml(raid: Raid, answer: RaidAnswer) {
  const { town } = game;
  const { name, so } = ANSWER_WORDS[answer];
  const problem = answerProblem(town, raid, answer);
  const isSaid = raid.answer === answer;
  const isOff = isSaid && answer === 'sail' && !!whyNoSail(town);
  return html(
    `<div class="answer" data-key="${answer}"><button data-do="answer-raid" data-answer="${answer}" aria-pressed="${isSaid}"${problem ? ' disabled' : ''}>${isSaid ? mark(isOff ? 'open' : 'done') : ''}<span>${name}</span></button>`,
    `<div><p>${answer === 'go' && comesBySea(raid.who) ? beachSo(raid) : so}</p>${costOf(raid, answer)}</div></div>`,
  );
}
const beachSo = (raid: Raid) =>
  `${WAR_WORDS.raid.beach}${slipsBy({ ...raid, answer: 'go' }) ? ` ${WAR_WORDS.raid.slips}` : ''}`;
const needsHtml = ({ plots, farms, landings, food, grain, coins }: PeaceNeeds) =>
  html(
    coins > 0 && `<p><b>${ANSWER_NEEDS.coins(coins)}</b></p>`,
    '<ul class="marks">',
    grain && need(QUARREL_PANEL.grain, grain.now, grain.wants),
    plots && need(ANSWER_NEEDS.plots, plots.now, plots.wants),
    farms && need(QUARREL_PANEL.farms, farms.now, farms.wants),
    landings && need(FLEET_WORDS.landings, landings.now, landings.wants),
    need(ANSWER_NEEDS.food, food.now, food.wants),
    '</ul>',
  );
const dateOf = (at: number) => {
  const { year, month } = dateAt(game.town, at);
  return `${MONTH_NAMES[month - 1]} ${yearName(year)}`;
};
/** What they want, how it stands, how it ends, and the way out: on any day on which nobody is on his way, a peace. */
function quarrelHtml() {
  const { town } = game;
  const { quarrel, toll, coming } = warOf(town)!;
  const row = (name: string, value: string) =>
    `<tr><th scope="row">${name}</th><td class="end">${value}</td></tr>`;
  const bridge =
    toll &&
    html(
      `<section data-key="toll"><h2>${QUARREL_PANEL.tollTitle}</h2><p>${QUARREL_PANEL.toll(tollAMonth(town), dateOf(toll.until))}</p>`,
      `<button data-do="buy-road"${town.state.money - priceOfRoad(town) < town.creditLimit ? ' disabled' : ''}>${QUARREL_PANEL.buy(priceOfRoad(town))}</button></section>`,
    );
  if (!quarrel) return bridge || '';
  const needs = needsNow(town);
  return html(
    `<section data-key="quarrel"><h2>${QUARREL_PANEL.title[quarrel.who]}</h2><p>${QUARREL_PANEL.wants[quarrel.who]}</p>`,
    `<table><tbody>${row(QUARREL_PANEL.held, `${quarrel.won} / ${QUARREL.ends}`)}${row(QUARREL_PANEL.lost, `${quarrel.lost} / ${QUARREL.ends}`)}${row(QUARREL_PANEL.visits, `${quarrel.visits} / ${QUARREL.visits}`)}</tbody></table>`,
    `<p class="dim">${QUARREL_PANEL.ends}</p>`,
    (quarrel.won > 0 || quarrel.lost > 0) &&
      `<p>${quarrel.won ? QUARREL_PANEL.cheaper : QUARREL_PANEL.dearer}</p>`,
    !coming &&
      `<div class="answer"><button data-do="make-peace"${canMakePeace(town, needs) ? ' disabled' : ''}><span>${QUARREL_PANEL.offer}</span></button><div>${needsHtml(needs)}</div></div>`,
    '</section>',
    bridge,
  );
}
const need = (text: string, now: number, wants: number) =>
  `<li class="${now >= wants ? 'done' : ''}">${mark(now >= wants ? 'done' : 'open')}<span>${text}</span><small><b>${Math.min(now, wants)}</b> / ${wants}</small></li>`;
/** What it takes, before he presses. */
function costOf(raid: Raid, answer: RaidAnswer): string {
  const { town } = game;
  if (answer === 'talk') {
    return needsHtml(talkNeeds(town, raid));
  }
  if (answer === 'pay') return `<p><b>${ANSWER_NEEDS.coins(priceOfPeace(town, raid))}</b></p>`;
  if (answer === 'give')
    return `<p><b>${ANSWER_NEEDS.loads(loadsFor(raid), aimName(town.bld(raid.aim)?.kind ?? 'store'))}</b></p>`;
  if (answer === 'shut') return shutHtml(raid);
  if ((answer === 'go' || answer === 'sail') && answerProblem(town, raid, answer) === 'late')
    return `<p class="dim">${WAR_WORDS.raid.late}</p>`;
  const stop = answer === 'sail' ? whyNoSail(town) : undefined;
  if (stop) return `<p class="warn"><b>${SAIL_WORDS.off}</b> ${SAIL_STOPS[stop.why].long(stop.spears)}.</p>`;
  if (answer === 'sail') {
    const odds = oddsAtSea(town, raid);
    return odds && !answerProblem(town, raid, 'sail')
      ? oddsHtml(odds, WAR_WORDS.fight.onWater)
      : `<p class="dim">${FLEET_WORDS.noShips}</p>`;
  }
  const called = warOf(town)!.bands.filter((b) => b.called && !b.aboard);
  const goes = called.length ? called : readyBands(town);
  const odds = oddsOf(town, raid, goes);
  if (!odds) return `<p class="dim">${ANSWER_NEEDS.none}</p>`;
  return html(oddsHtml(odds), fieldsHtml(raid, goes), !called.length && stopsHtml(goes));
}
const oddsHtml = ({ odds, falls }: NonNullable<ReturnType<typeof oddsOf>>, what = WAR_WORDS.fight.chance) =>
  `<p>${what}: <b>${WAR_WORDS.odds[odds].toLowerCase()}</b>. ${WAR_WORDS.falls(falls)}</p>`;
/** With a signal tower one chooses the ground. Each says what one sees there and how it would end. */
function fieldsHtml(raid: Raid, goes: Band[]) {
  const { town } = game;
  const fields = fieldsFor(town, raid);
  if (!fields.length) return '';
  const chosen = raid.field ?? fields[0].middle;
  return html(
    `<p class="dim">${WAR_WORDS.raid.where}</p><div class="fields" role="group" aria-label="${WAR_WORDS.raid.where}">`,
    ...fields.map(({ kind, middle, than }) => {
      const odds = oddsOf(town, { ...raid, field: middle }, goes)!;
      return `<button data-do="choose-field" data-tile="${middle}" aria-pressed="${middle === chosen}">${middle === chosen ? mark('done') : ''}<span>${WAR_WORDS.raid.fields[kind]}${than ? `, ${WAR_WORDS.raid.than[than]}` : ''}</span><small>${WAR_WORDS.odds[odds.odds]}</small></button>`;
    }),
    `<button class="show" data-do="show-field" data-tile="${chosen}">${svg('pin')}${WAR_WORDS.raid.show}</button></div>`,
  );
}
/** What the wall says to it: who must stay on it, and what those outside will do. */
function shutHtml(raid: Raid): string {
  const { town } = game;
  const problem = answerProblem(town, raid, 'shut');
  if (problem === 'noWall') return `<p class="dim">${WALL_PANEL.none}</p>`;
  if (problem === 'open')
    return `<p class="warn">${WALL_PANEL.open(homesOutside(town).length)}</p><button data-do="show-way-in">${svg('pin')}${WALL_PANEL.way}</button>`;
  const ready = readyBands(town);
  const men = ready.reduce((sum, { men }) => sum + men.length, 0);
  const isTried = triesWall(town, raid, men);
  const says = raid.brings?.length
    ? WALL_PANEL.brings
    : isTried
      ? WALL_PANEL.tries(ready.length > 0)
      : WALL_PANEL.sits;
  const odds = isTried ? oddsOf(town, raid, ready, heldGoal(town)) : undefined;
  return `<p>${says}</p>${odds ? oddsHtml(odds, WAR_WORDS.fight.onWall) : ''}<p class="dim">${WALL_PANEL.crews(SHUT.crew * crewed(town))}</p>`;
}
/** "Bakery, 2 Kilns". */
function stopsHtml(bands: Band[]) {
  const kinds = whatStops(game.town, bands);
  if (!kinds.length) return `<p class="dim">${words.stopsNothing}</p>`;
  const counts = new Map<Kind, number>();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const list = [...counts].map(([kind, n]) =>
    n > 1 ? `${n} × ${BUILDING_NAMES[kind]}` : BUILDING_NAMES[kind],
  );
  return `<p><span class="dim">${words.stops}:</span> ${list.join(', ')}</p>`;
}

// ---------- the bands ----------
/** One word for its state, and a mark: never the colour alone. */
function stateOf(band: Band): { text: string; isGood: boolean } {
  if (band.called) return { text: words.called, isGood: true };
  if (isReady(band)) return { text: band.aboard ? FLEET_WORDS.aboard : words.ready, isGood: true };
  const [lack] = lacksOf(band);
  // Nobody here makes such a thing.
  const maker = lack && LOTS[lack.piece].by;
  if (maker && !game.town.state.blds.some(({ kind }) => kind === maker))
    return { text: words.noShop(BUILDING_NAMES[maker]), isGood: false };
  if (lack) return { text: words.lacks(lack.men, lack.piece), isGood: false };
  if (lacksField(game.town, band)) return { text: words.noField, isGood: false };
  return { text: drillLeft(band) ? words.drill(drillLeft(band)) : words.fewMen, isGood: false };
}
function bandsHtml() {
  const { town } = game;
  const { bands } = warOf(town)!;
  return html(
    `<section class="bands" data-key="bands"><h2>${words.bands} <small>${words.places(bands.length, mostBands(town))}</small></h2>`,
    bands.length
      ? `<table><tbody>${bands.map(bandRow).join('')}</tbody></table>`
      : `<p class="dim">${words.noBands}</p>`,
    `<h3>${words.form}</h3><div class="forms">`,
    // Nobody asks for old soldiers where none live.
    ...OUR_UNITS.filter((unit) => unit !== 'veteran' || warOf(town)!.veterans).map((unit) => {
      const problem = bandProblem(town, unit);
      return html(
        `<button data-do="form-band" data-unit="${unit}"${problem ? ' disabled' : ''}><span>${UNIT_NAMES[unit]}</span>`,
        `<small>${problem ? words.problems[problem] : UNIT_LINES[unit]}</small></button>`,
      );
    }),
    '</div></section>',
  );
}
function bandRow(band: Band) {
  const { text, isGood } = stateOf(band);
  const isOpen = open === band.id;
  return html(
    `<tr class="leads" data-key="band-${band.id}" data-do="open-band" data-id="${band.id}"><th scope="row"><button class="go" aria-expanded="${isOpen}">${signHtml(band.sign)}${SIGN_NAMES[band.sign]}</button></th>`,
    `<td>${UNIT_NAMES[band.unit]}</td><td>${words.men(band.men.length)}</td>`,
    `<td class="heart">${mark(isGood ? 'done' : 'open')}${text}</td></tr>`,
    isOpen && `<tr class="detail" data-key="men-${band.id}"><td colspan="4">${menHtml(band)}</td></tr>`,
  );
}
/** With a ship of war, and while nobody is out, a band of spears can change its place. */
const isBoarding = (band: Band) =>
  !band.called &&
  !warOf(game.town)!.fight &&
  mayServe(band) &&
  (!!band.aboard || warShips(game.town).length > 0);
/** Who they are, by name and by work, and what stands still without them. */
function menHtml(band: Band) {
  return html(
    `<ul class="men">${band.men.map((man) => `<li><b>${asText(manName(man))}</b> ${tradeOf(man.trade)}</li>`).join('')}</ul>`,
    band.skill > 0 && `<p class="dim">${words.skill(band.skill)}</p>`,
    !band.called && stopsHtml([band]),
    isBoarding(band) &&
      `<button data-do="board-band" data-id="${band.id}">${band.aboard ? FLEET_WORDS.setAshore : FLEET_WORDS.setAboard}</button>`,
    !warOf(game.town)!.fight &&
      !band.called &&
      `<button data-do="drop-band" data-id="${band.id}">${words.drop}</button>`,
  );
}
function armsHtml() {
  const { pieces } = warOf(game.town)!;
  const list = PIECES_OF_ARMS.filter((piece: Piece) => pieces[piece] > 0);
  if (!list.length) return '';
  return `<p data-key="arms"><span class="dim">${words.arms}:</span> ${list.map((piece) => `${pieces[piece]} ${PIECE_NAMES[piece].toLowerCase()}`).join(', ')}</p>`;
}

// ---------- the wall ----------
function ringHtml() {
  const { town } = game;
  if (!wallsOf(town).length) return '';
  const outside = homesOutside(town).length;
  const isOpen = !isClosed(town);
  const says = isOpen ? WALL_PANEL.open(outside) : WALL_PANEL.closed;
  return html(
    `<section data-key="ring"><h2>${WALL_PANEL.title}</h2><p class="${isOpen ? '' : 'state'}">${mark(isOpen ? 'open' : 'done')}${says}${!isOpen && outside ? ` ${WALL_PANEL.outside(outside)}` : ''}</p>`,
    !isOpen && crewed(town) > 0 && `<p class="dim">${WALL_PANEL.passes(strengthOf(town, 0))}</p>`,
    outside > 0 && `<button data-do="show-way-in">${svg('pin')}${WALL_PANEL.way}</button>`,
    '</section>',
  );
}

// ---------- the stone ----------
function stoneHtml() {
  const { stone, past } = warOf(game.town)!;
  const theirs = past.reduce((sum, one) => sum + (one.theirs?.died ?? 0), 0);
  if (!stone.length && !theirs) return '';
  const paid = pensionsNow(game.town);
  return html(
    `<section class="names-stone" data-key="stone"><h2>${words.stone}</h2><ul>`,
    ...stone.map(
      (man) =>
        `<li>${asText(manName(man))}, ${tradeOf(man.trade)}<small>${yearName(dateAt(game.town, man.month).year)}</small></li>`,
    ),
    theirs > 0 && `<li>${WAR_WORDS.theirDead(theirs)}</li>`,
    '</ul>',
    pensionHtml() || (paid > 0 && `<p>${WAR_WORDS.pension.now(paid)}</p>`),
    '</section>',
  );
}

onAction({
  'make-peace': () => {
    boxLog.change(() => offerPeace(game.town));
    commands.refresh();
  },
  'buy-road': () => {
    boxLog.change(() => buyRoad(game.town));
    commands.refresh();
  },
  'choose-field': ({ dataset }) => {
    chooseField(game.town, Number(dataset.tile));
    commands.refresh();
  },
  'show-field': ({ dataset }) => {
    closeLedger();
    game.view.goTo(game.town, Number(dataset.tile));
    commands.refresh();
  },
  /** Draws on the map how they walk in, and goes to the tile where a wall would stop them. */
  'show-way-in': () => {
    const { town, view } = game;
    const [home] = homesOutside(town);
    const way = home && wayIn(town, home);
    if (!way) return;
    closeLedger();
    commands.setTool('townWall');
    view.wayIn = way;
    // The place nearest to a wall that stands: there is the hole.
    const walls = wallsOf(town).flatMap(({ tiles }) => tiles);
    const far = (tile: number) => {
      const [x, y] = xyOf(town, tile);
      return Math.min(
        ...walls.map((one) => Math.abs(xyOf(town, one)[0] - x) + Math.abs(xyOf(town, one)[1] - y)),
      );
    };
    view.goTo(
      town,
      walls.length ? way.reduce((best, tile) => (far(tile) < far(best) ? tile : best)) : way[0],
    );
  },
  'answer-raid': ({ dataset }) => {
    answerRaid(game.town, dataset.answer as RaidAnswer);
    commands.refresh();
  },
  'form-band': ({ dataset }) => {
    open = formBand(game.town, dataset.unit as OurUnit)?.id;
    commands.refresh();
  },
  'open-band': ({ dataset }) => {
    const id = Number(dataset.id);
    open = open === id ? undefined : id;
    commands.refresh();
  },
  'board-band': ({ dataset }) => {
    const id = Number(dataset.id);
    setAboard(game.town, id, !warOf(game.town)!.bands.find((b) => b.id === id)?.aboard);
    commands.refresh();
  },
  'drop-band': ({ dataset }) => {
    dropBand(game.town, Number(dataset.id));
    commands.refresh();
  },
});

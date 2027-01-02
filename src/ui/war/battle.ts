// A fight on the screen: the card before it, one low strip while it lasts, and what is left of it. The map stays in sight, and the
// captain leads. Nothing here can change how it ends, except to go home.

import { box as boxLog } from '../../blackbox/box';
import type { WarHull } from '../../data/hulls';
import { SHIP_NAMES } from '../../data/text/ships';
import {
  firstName,
  manName,
  SIGN_NAMES,
  THEIR_NAMES,
  tradeOf,
  UNIT_NAMES,
  WAR_WORDS,
} from '../../data/text/war';
import { FINE } from '../../data/war/rules';
import { type OurUnit, type TheirUnit, UNITS } from '../../data/war/units';
import type { PastRaid } from '../../sim/types';
import { captainOf, fightOf, finishFight, hasBegun, newRaidReport, readRaid } from '../../sim/war/battle';
import { warOf } from '../../sim/war/book';
import { AHEAD, type FightBand, isThere, MANNERS, menOf, moodOf } from '../../sim/war/fight';
import { signOf } from '../../sim/war/fleet';
import { oddsNow } from '../../sim/war/odds';
import { comesBySea } from '../../sim/war/sea';
import { headingTo } from '../../view/camera';
import { $, asText, html, onAction, paint, setHidden } from '../dom';
import { commands, game } from '../game';
import { svg } from '../icons';
import { closeLedger } from '../ledger';
import { closeAllScreens, closeScreen, isOpen, showScreen } from '../screens';
import { chooseBand, chosenBand, forgetCommand, goAt, isPlacing, onCommand } from './command';
import { pensionHtml } from './pension';
import { signHtml } from './signs';

const words = WAR_WORDS.fight;
/** The fight whose first card was read, by its seed. */
let begun: number | undefined;

/** A fight is there, and nobody has said yet how it begins. */
export const fightWaits = () => {
  const f = fightOf(game.town);
  return !!f && !hasBegun(f) && begun !== f.seed;
};
/** With each refresh of the panels: does a fight begin, go on, or end? True while one is on or its page is open. */
export function watchFight(): boolean {
  const { town } = game;
  const f = fightOf(town);
  const bar = $('fight');
  document.body.classList.toggle('fights', !!f);
  setHidden(bar, !f || isOpen('raid-begins'));
  if (f) {
    if (begun !== f.seed && !isOpen('raid-begins')) begin();
    else if (!bar.hidden) paint(bar, fightHtml());
    return true;
  }
  if (begun !== undefined) forgetCommand();
  if (sizeBefore !== undefined) game.view.resize(sizeBefore);
  if (turnBefore !== undefined && turnBefore !== game.view.turn)
    game.view.rotate(game.town, turnBefore - game.view.turn);
  sizeBefore = turnBefore = begun = undefined;
  closeScreen('raid-begins');
  const report = newRaidReport(town);
  if (report && !isOpen()) showReport();
  return !!report;
}

function begin() {
  const { town, view } = game;
  const f = fightOf(town)!;
  closeAllScreens();
  closeLedger();
  forgetCommand();
  commands.setTool('hand');
  commands.setSpeed(1);
  sizeBefore ??= view.world.scale.x;
  let isTurned = false;
  // A wall hides who stands before it, so we look at it from outside.
  if (f.walls) {
    turnBefore ??= view.turn;
    const side = headingTo(view, ...AHEAD[f.ours]);
    isTurned = side === 1 || side === 2;
    if (isTurned) view.rotate(town, 2);
  }
  // All bands, with room around them to go to.
  const places = f.bands.flatMap(({ x, y }): Place[] =>
    [-ROOM, ROOM].flatMap((dx): Place[] =>
      [-ROOM, ROOM].map(
        (dy): Place => [within(x / FINE + dx, town.map.size), within(y / FINE + dy, town.map.size)],
      ),
    ),
  );
  // At a wall also a part of what lies behind it: that is what they fight for.
  if (f.walls)
    for (const b of f.bands.filter(({ side }) => !side)) {
      const [ax, ay] = AHEAD[f.ours];
      places.push([
        within(b.x / FINE - ax * BEHIND_WALL, town.map.size),
        within(b.y / FINE - ay * BEHIND_WALL, town.map.size),
      ]);
    }
  const isLow = innerHeight <= 520;
  const part = {
    left: 0,
    right: innerWidth,
    top: isLow ? 0 : BAR.top,
    bottom: innerHeight - (isLow ? BAR.low : BAR.high),
  };
  view.showAll(town, places, part, isTurned);
  // Somebody opened a town in the middle of its fight.
  if (hasBegun(f)) {
    begun = f.seed;
    commands.setSpeed(0);
    return;
  }
  showScreen({
    id: 'raid-begins',
    label: words.title,
    html: beginHtml,
    escape: () => start(false),
    stopsClock: true,
  });
}
type Place = [x: number, y: number];
/** Tiles around the middle of a band, and of the town behind a wall. */
const ROOM = 2;
const BEHIND_WALL = 9;
const within = (n: number, size: number) => Math.max(0, Math.min(size - 0.01, n));
/** Pixels at the top and at the foot of the screen that panels cover. */
const BAR = { top: 64, high: 96, low: 116 };
/** How near the map was. It goes back to that. */
let sizeBefore: number | undefined;
let turnBefore: number | undefined;
/** "leads": the player puts his men down first, and the clock stands. */
function start(leads: boolean) {
  const f = fightOf(game.town);
  begun = f?.seed;
  closeScreen('raid-begins');
  if (leads && f) chooseBand(f.bands.findIndex((b) => b.side === 0 && isThere(b)));
  commands.setSpeed(leads ? 0 : 1);
  commands.refresh();
  watchFight();
}
function beginHtml() {
  const { town } = game;
  const f = fightOf(town);
  const book = warOf(town);
  if (!f || !book?.coming) return '';
  const odds = oddsNow(town);
  const isAtWall = !!f.walls;
  const leader = captainOf(game.town);
  const name = leader ? asText(firstName(leader)) : '';
  return html(
    `<header><h1>${words.title}</h1></header>`,
    `<p>${f.sea ? words.water(menOf(f, 0), menOf(f, 1)) : isAtWall ? words.wall(menOf(f, 0), menOf(f, 1)) : words.ground(menOf(f, 0), menOf(f, 1), comesBySea(book.coming.who))}</p>`,
    `<p class="small">${words.waits} ${odds ? `${f.sea ? words.onWater : isAtWall ? words.onWall : words.chance}: <b>${WAR_WORDS.odds[odds.odds].toLowerCase()}.</b>` : ''}</p>`,
    `<footer><button class="main" data-do="begin-fight">${words.heLeads(name)}</button><button data-do="lead-fight">${words.iLead}</button><button data-do="end-fight">${words.end}</button></footer>`,
  );
}

// ---------- while it lasts ----------
const nameOf = (b: FightBand) => {
  const own = b.side === 0 ? warOf(game.town)!.bands.find(({ id }) => id === b.band) : undefined;
  if (b.ship !== undefined) return SHIP_NAMES[b.unit as WarHull];
  return own ? SIGN_NAMES[own.sign] : THEIR_NAMES[b.unit as TheirUnit].name;
};
const stateOf = (b: FightBand) => (isThere(b) ? words.heart[moodOf(b)] : b.ran ? words.ran : words.went);
const strengthHtml = (b: FightBand) =>
  `<i class="strength" aria-hidden="true"><i style="width:${Math.round((100 * b.men) / b.began)}%"></i></i>`;
/** A band of ours: its sign, how many stand, and how they feel. All the rest is said when somebody asks for it. */
function tokenHtml(b: FightBand, at: number) {
  const sign = signOf(game.town, b);
  const isGone = !isThere(b);
  // Seconds in the rules, and throws in the hand: a word is enough.
  const { throws } = UNITS[b.unit];
  const says = [
    nameOf(b),
    b.ship === undefined && UNIT_NAMES[b.unit as OurUnit],
    words.men(b.men, b.began),
    stateOf(b),
    !isGone && b.order && words.manners[b.order.manner],
    !isGone && throws && words.throws(b.casts! / throws.casts),
  ]
    .filter(Boolean)
    .join(', ');
  const inside = html(
    `${signHtml(sign)}<b>${b.men}</b><small class="mood" data-mood="${isGone ? 'gone' : moodOf(b)}">${stateOf(b)}</small>`,
    strengthHtml(b),
  );
  return isGone
    ? `<li class="gone"><div class="band" title="${says}">${inside}</div></li>`
    : `<li><button class="band" data-do="choose-band" data-band="${at}" data-key="band-${at}" title="${says}" aria-label="${says}" aria-pressed="${chosenBand() === at}">${inside}</button></li>`;
}
/** Is the list of theirs open? One line is enough for most of the time. */
let seesTheirs = false;
/** One of theirs in the list. A press sends the chosen band at it, or all bands when none is chosen. */
function rowHtml(b: FightBand) {
  const isGone = !isThere(b);
  const at = fightOf(game.town)!.bands.indexOf(b);
  const inside = `<span>${nameOf(b)}</span><small class="mood" data-mood="${isGone ? 'gone' : moodOf(b)}">${stateOf(b)}</small><span class="end">${words.men(b.men, b.began)}</span>`;
  return isGone
    ? `<li class="gone"><div>${inside}</div></li>`
    : `<li><button data-do="go-at" data-band="${at}" data-key="theirs-${at}" aria-label="${words.goAt(nameOf(b))}, ${stateOf(b)}, ${words.men(b.men, b.began)}">${inside}</button></li>`;
}
function theirsHtml(bands: FightBand[]) {
  const counts = new Map<string, number>();
  for (const b of bands) counts.set(stateOf(b), (counts.get(stateOf(b)) ?? 0) + 1);
  const line = [...counts].map(([state, n]) => `${n} ${state.toLowerCase()}`).join(', ');
  const sum = (of: 'men' | 'began') => bands.reduce((all, b) => all + b[of], 0);
  return html(
    `<button class="theirs" data-do="see-theirs" aria-expanded="${seesTheirs}"><b>${words.theirs} ${words.men(sum('men'), sum('began'))}</b><small>${line}</small>${svg(seesTheirs ? 'down' : 'up', 16)}</button>`,
    seesTheirs && `<ul class="list" data-key="theirs">${bands.map(rowHtml).join('')}</ul>`,
  );
}
function fightHtml() {
  const f = fightOf(game.town)!;
  const isOver = f.winner !== undefined;
  const at = chosenBand();
  const one = at === undefined ? undefined : f.bands[at];
  const manner = one?.order?.manner;
  const isLed = f.bands.some((b) => b.side === 0 && b.order);
  const leader = captainOf(game.town);
  const button = (does: string, text: string, key: string, more = '') =>
    `<button data-do="${does}" title="${text}${key ? ` (${key})` : ''}" ${more}${isOver ? ' disabled' : ''}><span>${text}</span></button>`;
  $('fight').classList.toggle('many', f.bands.filter((b) => !b.side).length > 4);
  return html(
    `<ul class="ours" aria-label="${words.ours}">${f.bands.map((b, i) => (b.side ? '' : tokenHtml(b, i))).join('')}</ul>`,
    `<div class="tells orders" role="group" aria-label="${one ? nameOf(one) : words.all}">`,
    ...MANNERS.map((one) =>
      button(
        'tell-band',
        words.manners[one],
        KEYS[one],
        `data-manner="${one}" aria-pressed="${manner === one}"`,
      ),
    ),
    '</div><div class="tells goes">',
    `<button class="main" data-do="fight-pause">${game.speed ? words.pause : isPlacing() ? words.begin : words.goOn}</button>`,
    `<button data-do="end-fight">${words.end}</button>`,
    // The last one in the page and the first one on the screen: so the others stay what they are when it comes and goes.
    isLed && button('captain-leads', words.heLeads(leader ? asText(firstName(leader)) : ''), ''),
    '</div>',
    `<p class="says" aria-live="polite">${one ? words.place(nameOf(one)) : isPlacing() ? words.choose : words.all}</p>`,
    theirsHtml(f.bands.filter((b) => b.side === 1)),
  );
}
const KEYS = { hold: 'H', go: 'A', shields: 'S', back: 'B' };

// ---------- afterwards ----------
function showReport() {
  showScreen({
    id: 'raid-report',
    label: WAR_WORDS.raid.title,
    html: reportHtml,
    escape: close,
    stopsClock: true,
  });
}
function close() {
  boxLog.change(() => readRaid(game.town));
  closeScreen('raid-report');
  commands.refresh();
}
function reportHtml() {
  const { report } = WAR_WORDS;
  const book = warOf(game.town);
  const past = book?.past.at(-1) as PastRaid;
  if (!book || !past?.ours || !past.theirs) return '';
  const dead = book.stone.filter(({ month }) => month === past.month);
  const row = (name: string, ours: number | string, theirs: number | string) =>
    `<tr><th scope="row">${name}</th><td>${ours}</td><td>${theirs}</td></tr>`;
  return html(
    `<header><h1>${past.how === 'won' && comesBySea(past.who) ? report.wonSea : report[past.how as 'won' | 'lost' | 'home']}</h1></header>`,
    `<table><thead><tr><th></th><th>${report.ours}</th><th>${report.theirs}</th></tr></thead><tbody>`,
    row(report.called, past.ours.called, past.theirs.came ?? past.men),
    row(report.hurt, past.ours.hurt, ''),
    row(report.died, past.ours.died, past.theirs.died),
    '</tbody></table>',
    dead.length > 0 &&
      `<ul class="dead">${dead.map((man) => `<li><b>${asText(manName(man))}</b>, ${tradeOf(man.trade)}</li>`).join('')}</ul>`,
    (past.how !== 'won' || !!past.loads) &&
      `<p>${report.lostLoads(past.loads ?? 0, past.coins ?? 0)} ${past.worth ? report.worth(past.worth) : ''}</p>`,
    pensionHtml(),
    past.ours.hurt > 0 &&
      `<p class="dim">${report.healed(Math.max(...book.hurt.map(({ until }) => until)) - past.month)}</p>`,
    `<footer><button class="main" data-do="read-raid">${report.close}</button></footer>`,
  );
}

onCommand(() => {
  commands.refresh();
  watchFight();
});
onAction({
  'begin-fight': () => start(false),
  'lead-fight': () => start(true),
  'end-fight': () => {
    begun = fightOf(game.town)?.seed;
    closeScreen('raid-begins');
    boxLog.change(() => finishFight(game.town));
    commands.refresh();
    watchFight();
  },
  'go-at': ({ dataset }) => goAt(Number(dataset.band)),
  'see-theirs': () => {
    seesTheirs = !seesTheirs;
    watchFight();
  },
  'fight-pause': () => {
    if (!game.speed) chooseBand(undefined);
    commands.setSpeed(game.speed ? 0 : 1);
    watchFight();
  },
  'read-raid': close,
});

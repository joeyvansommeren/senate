// Fire in the panels: what a warm roof says, the note in the plan "Safety", which roofs a tool would make safe, and the
// panel of a ruin. The rules are in src/sim/fire.ts and src/sim/ruins.ts.
import { PIECES } from '../data/beauty';
import { familyName, familyOf } from '../data/families';
import { FIRE } from '../data/fire';
import {
  ACTIONS,
  BUILDING_NAMES,
  dateName,
  FAMILY_HOUSE,
  FIRE_PANEL,
  loads,
  MONTH_NAMES,
  QUALITY_NAMES,
  RUIN,
  TIPS,
} from '../data/text';
import type { Proposal } from '../sim/beautyPlans';
import { today } from '../sim/calendar';
import { fireDetails, firePrices, fireStage, hasRoof, helpInTime, roofsSaved, watchSite } from '../sim/fire';
import { doorsOf } from '../sim/ground';
import {
  buildAgain,
  burntIn,
  clearRuin,
  inTents,
  rebuildPrice,
  rebuildProblem,
  ruinAt,
  ruinsOf,
} from '../sim/ruins';
import { isUnneeded } from '../sim/staff';
import type { Town } from '../sim/town';
import type { Bld, Ruin } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { showInfo } from './info';
import { showPlace } from './look';
import { play } from './sound';
import { hasTool, nameOf } from './tools';
import { bucketsHtml } from './visitPanel';

// ---------- a roof ----------
/** The danger in one sentence. The last month belongs to the flames. */
function stageSays({ stage, monthsLeft = 1 }: ReturnType<typeof fireDetails>) {
  if (stage === 'burning') return FIRE_PANEL.burning;
  return stage ? FIRE_PANEL[stage](monthsLeft - 1) : '';
}
/** At most three lines for the note at the pointer in the plan "Safety": the word, the reason and what helps. */
export function roofSays(t: Town, b: Bld): string {
  const roof = fireDetails(t, b);
  const word = hasRoof(b) && (stageSays(roof) || roof.word);
  return [word, roof.reason, roof.help].filter(Boolean).join('\n');
}
/** In a panel, only for the roof that warns: then nothing else about this building matters. */
export function fireHtml(b: Bld) {
  const { town } = game;
  const roof = fireDetails(town, b);
  if (!roof.stage) return '';
  const prices = firePrices(town, b);
  const site = watchSite(town, b);
  const inTime = helpInTime(town, b);
  const isLate = roof.round === undefined && !inTime.watch;
  const tool = roof.round === undefined && inTime.watch && hasTool('watch');
  const fountain = isLate && hasTool('fountain') ? inTime.fountain : undefined;
  return html(
    `<p class="cause warn">${stageSays(roof)}</p>`,
    // The next line says what comes too late, so this one does not recommend it.
    `<p>${isLate ? roof.reason : `${roof.reason} ${roof.help}`}</p>`,
    isLate
      ? `<p>${FIRE_PANEL.late}${fountain === undefined ? '' : ` ${FIRE_PANEL.fountain}`}</p>`
      : prices.watch && `<p>${prices.watch}${site === undefined ? ` ${FIRE_PANEL.noSite}` : ''}</p>`,
    `<p>${prices.repair}</p>`,
    '<div class="buttons">',
    tool &&
      site !== undefined &&
      `<button class="main" data-do="watch-site" data-id="${b.id}">${svg('watch')}${FIRE_PANEL.site}</button>`,
    tool &&
      site === undefined &&
      `<button class="main" data-do="take" data-tool="watch">${svg('watch')}${ACTIONS.take(nameOf('watch'))}</button>`,
    fountain !== undefined &&
      `<button class="main" data-do="fountain-site" data-id="${b.id}">${svg('fountain')}${FIRE_PANEL.fountainSite}</button>`,
    `<button data-do="lens" data-lens="safety" aria-pressed="${game.view.lens === 'safety'}">${svg('pin')}${ACTIONS.show}</button>`,
    '</div>',
    bucketsHtml(b),
  );
}
/** One row, from "Warm" on. A cool roof is no news, and a roof that warns has said more already. */
export const roofRow = (b: Bld) =>
  (b.heat ?? 0) >= FIRE.warm &&
  !fireStage(game.town, b) &&
  `<div><dt>${FIRE_PANEL.roof}</dt><dd>${fireDetails(game.town, b).word}</dd></div>`;

// ---------- what a tool would do ----------
/** Roofs that become safe, and the line about it for the note. */
function saved(ids: number[]) {
  return { ids, words: ids.length ? FIRE_PANEL.becomeSafe(ids.length) : '' };
}
export function savedByWalk(walk: number[]) {
  const ids = roofsSaved(game.town, { walk });
  return { ids, words: ids.length ? FIRE_PANEL.onRound(ids.length) : '' };
}
export const savedByWater = (x: number, y: number) => saved(roofsSaved(game.town, { water: [{ x, y }] }));
/** Only the basins of a garden count, and not if they would stay dry. */
export function savedByGarden({ pieces, dry }: Proposal) {
  const { size } = game.town.map;
  const water = pieces
    .filter(({ kind }) => PIECES[kind].water > 0)
    .map(({ tile }) => ({ x: tile % size, y: Math.floor(tile / size) }));
  return saved(dry || !water.length ? [] : roofsSaved(game.town, { water }));
}
/** Would a watchman take this new line? He takes one that passes his post, as long as he has less than two. */
export function isForWatch(walk: number[]) {
  const { town, redraw } = game;
  const posts = town.listOf('watch', ['watch']);
  if (redraw !== null) return posts.some((b) => b.beats.includes(redraw));
  return posts.some((b) => b.beats.length < 2 && doorsOf(town, b).some((door) => walk.includes(door)));
}

// ---------- a ruin ----------
/** Also when the panel is about the building that just burnt: its ruin has the same id. */
export function chosenRuin() {
  const { bld, ruin } = game.view.chosen;
  return ruinsOf(game.town).find(({ id }) => id === (ruin ?? bld));
}
const nameOfRuin = ({ kind }: Ruin) => (kind === 'plot' ? 'home' : BUILDING_NAMES[kind]);
/** The month in which the roof came down. */
function dateOfRuin(t: Town, { month }: Ruin) {
  const now = today(t);
  const at = now.month - 1 - (t.month() - month);
  return dateName(MONTH_NAMES[((at % 12) + 12) % 12], now.year + Math.floor(at / 12));
}
function stood(t: Town, r: Ruin) {
  const family = familyOf(r);
  const home = family === undefined ? RUIN.home(QUALITY_NAMES[r.q]) : FAMILY_HOUSE(familyName(family));
  return RUIN.stood(r.kind === 'plot' ? home : RUIN.other(BUILDING_NAMES[r.kind]), dateOfRuin(t, r));
}

export function ruinHtml(r: Ruin) {
  const { town } = game;
  const people = inTents(r);
  const lost = burntIn(r);
  const { stone = 0 } = r.lost;
  const price = rebuildPrice(r);
  const problem = rebuildProblem(town, r);
  // Nobody pays again for what nobody needs.
  const isGone = isUnneeded(town, r.kind);
  const short = Math.ceil(price.coins - (town.state.money - town.creditLimit));
  const lacks =
    problem === 'money' ? `${TIPS.short(short)}.` : problem === 'wood' ? RUIN.noWood : RUIN.noWater;
  const row = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
  return html(
    `<h1>${RUIN.title(nameOfRuin(r))}</h1>`,
    `<p>${stood(town, r)}</p>`,
    (people > 0 || lost > 0 || stone > 0) &&
      `<dl>${html(people > 0 && row(RUIN.tents, RUIN.people(people)), lost > 0 && row(RUIN.lost, loads(lost)), stone > 0 && row(RUIN.stone, loads(stone)))}</dl>`,
    !isGone &&
      `<button class="main" data-do="build-again"${problem ? ' disabled' : ''}>${RUIN.again(price)}</button>`,
    !isGone && problem && `<p class="warn">${lacks}</p>`,
    `<section><p>${people ? RUIN.family(FIRE.seeksDoor) : RUIN.ground}</p>`,
    `<button data-do="clear-ruin">${RUIN.clear}</button></section>`,
  );
}
/** For the note beside the pointer. */
export const ruinNote = (r: Ruin) => `${RUIN.title(nameOfRuin(r))}. ${stood(game.town, r)}`;
/** Before Remove takes it away. */
export const clearNote = (r: Ruin) => (r.floors ? RUIN.family(FIRE.seeksDoor) : RUIN.ground);

onAction({
  'watch-site': (button) => {
    const { town } = game;
    const roof = town.bld(Number(button.dataset.id));
    if (!roof || !fireStage(town, roof)) return;
    const site = watchSite(town, roof);
    if (site === undefined) return;
    commands.setTool('watch');
    showPlace(site);
  },
  'fountain-site': (button) => {
    const { town } = game;
    const roof = town.bld(Number(button.dataset.id));
    const site = roof && helpInTime(town, roof).fountain;
    if (site === undefined) return;
    commands.setTool('fountain');
    showPlace(site);
  },
  /** From the news: the camera goes there, and the panel says what helps. */
  'show-fire': (button) => {
    const { town, view } = game;
    const tile = Number(button.dataset.place);
    const ruin = ruinAt(town, tile);
    view.chosen = ruin
      ? { ruin: ruin.id }
      : town.bld(town.buildingAt[tile])
        ? { bld: town.buildingAt[tile] }
        : {};
    showInfo();
    showPlace(tile);
  },
  'build-again': () => {
    const ruin = chosenRuin();
    const b = ruin && buildAgain(game.town, ruin.id);
    if (!b) return;
    play('place');
    game.view.chosen = { bld: b.id };
    showInfo();
    commands.refresh();
  },
  'clear-ruin': () => {
    const ruin = chosenRuin();
    if (!ruin || !clearRuin(game.town, ruin.id)) return;
    play('remove');
    game.view.chosen = {};
    showInfo();
    commands.refresh();
  },
});

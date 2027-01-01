// The panel about a great work: its stages as a row, what the next stage takes, and what is there.

import type { FirstPipe } from '../data/bigTown';
import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import { isGod, isTemple } from '../data/gods';
import { ALL_GOODS, LOAD } from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { CREDIT } from '../data/rules';
import {
  BEAM_NAMES,
  type BeamName,
  BIG_QUESTIONS,
  coins,
  GOOD_ICONS,
  GOOD_NAMES,
  LARGE_PANEL,
  loadCount,
  loadsOf,
  months,
  PIERS,
  STAGES,
  WORK,
} from '../data/text';
import { POWER_LINES } from '../data/text/gods';
import { GREAT_QUESTIONS } from '../data/text/greatWorks';
import { POST_WORDS, WHARF_WORDS } from '../data/text/posts';
import { SAGA_WORDS } from '../data/text/sagas';
import type { StageDef } from '../data/works';
import { MONTH } from '../data/year';
import { firstPipeSaves, pierOffers, waterAt } from '../sim/aqueduct';
import { likesPlace } from '../sim/gods';
import { doorsOf } from '../sim/ground';
import { withinReach } from '../sim/places';
import { isOpenPost } from '../sim/posts';
import { hasRock } from '../sim/quarryPlan';
import { isGoalGone } from '../sim/scenario';
import { isFromBefore, isWharf } from '../sim/shoreSide';
import { countWorkers, filledJobs } from '../sim/staff';
import type { Bld, Work } from '../sim/types';
import { isWorkOpen, lackingGoods, stagesOf } from '../sim/works';
import { pictureOfAqueduct } from '../view/aqueducts';
import { pictureOf, pictureOfAll } from '../view/art';
import { godLayers } from '../view/gods';
import { pictureOfHall } from '../view/halls';
import { sideOf, spriteName } from '../view/pictures';
import { ask } from './ask';
import { nameOfBuilding } from './buildingName';
import { asText, html, onAction } from './dom';
import { commands, game } from './game';
import { godHtml } from './gods';
import { greatHtml } from './greatWork';
import { mark, svg } from './icons';
import { postHtml } from './posts';
import { supplyHtml } from './supply';
import { handsHtml, lateHtml, monthsLeft } from './workHands';
import { cartsHtml, hallShop, pauseButton, progress, stateLine } from './workplace';

let beam: BeamName = 'you';
/** The answer to the question of a stage. Empty until the player chooses: it stays for ever. */
let answer = '';
/** Why the last start failed. */
let refused = '';
/** The number of the stage that the player looks at. Undefined = the next one. */
let looksAt: number | undefined;
/** What the player chose at the question that is open now. A great work of the camp marks its first answer: each of them is good. */
export const answerNow = (b: Bld, asks?: readonly string[]) =>
  answer || (isGreat(b.kind) ? (asks?.[0] ?? '') : '');
export const forgetWork = () => {
  refused = '';
  looksAt = undefined;
  answer = '';
};

export function workHtml(b: Bld) {
  if (isGreat(b.kind)) return greatHtml(b, looksAt, refused);
  const work = b.work!;
  // A town from before this rule may have begun already, and may finish that stage.
  if (!isWorkOpen(game.town, b) && !work.running)
    return `<h1>${nameOfBuilding(game.town, b)}</h1><p>${WORK.closed}</p>`;
  const stages = stagesOf(game.town, b);
  const shown = looksAt ?? work.done;
  const stage = stages[shown];
  const head = html(
    `<h1>${nameOfBuilding(game.town, b)}</h1>`,
    `<ol class="stages" style="--n:${stages.length}" aria-label="${WORK.stageOf(Math.min(work.done + 1, stages.length), stages.length)}">`,
    ...stages.map(({ id }, i) => stageMark(i, wordsOf(b, id).name, work, i === shown)),
    '</ol>',
  );
  const isHall = b.kind === 'marketHall' && work.done > 0;
  if (!stage)
    return html(
      head,
      isHall || isOpenPost(b)
        ? stateLine(b, isOpenPost(b) ? openWords(b) : undefined)
        : `<p class="state">${svg('check', 16)}${WORK.finished}</p>`,
      waterRows(b),
      answerRow(b),
      isHall && hallShop(b),
      (isHall || isOpenPost(b)) && pauseButton(b),
      postHtml(b),
      godHtml(b),
      work.name && `<p class="beam">${WORK.painted[work.name] ?? asText(work.name)}</p>`,
    );
  // Another stage than the next one: what it looks like, and what it gives.
  if (shown !== work.done)
    return html(
      head,
      `<figure data-key="${stage.id}">${stagePicture(b, shown, 1)}</figure>`,
      `<div class="stage"><h2>${wordsOf(b, stage.id).name}</h2><p>${givesOf(b, stage)}</p></div>`,
    );
  return html(
    head,
    `<div class="stage now"><h2>${wordsOf(b, stage.id).name}</h2><p>${givesOf(b, stage)}</p>${stagePicture(b, shown, SMALL)}</div>`,
    work.running && stateLine(b, WORK.works),
    work.running && supplyHtml(lackingGoods(b)),
    work.running && progress(1 - work.ticksLeft / (stage.months * MONTH)),
    // The question comes first: in a low window it would lie below the edge.
    stage.asks && (work.running ? answerRow(b) : questionHtml(b, stage)),
    choosesPiers(b) && piersHtml(b),
    waterRows(b),
    `<dl>${needs(b, choosesPiers(b) ? piersNow(b) : stage, work)}</dl>`,
    lateHtml(b),
    handsHtml(b),
    stage.id === 'opening' && !work.running && beamChoice(),
    cartsHtml(b),
    work.running ? pauseButton(b) : startButton(b, stage),
    isHall && hallShop(b),
    postHtml(b),
    !work.running && isOpenPost(b) && pauseButton(b),
    godHtml(b),
  );
}
/** A wharf at a river has its own words for the first stages of a port. */
function wordsOf(b: Bld, id: string) {
  if (!isWharf(game.town, b)) return STAGES[id];
  if (id === 'portCrane' && isFromBefore(game.town, b)) return WHARF_WORDS.oldCrane;
  return WHARF_WORDS.stages[id] ?? STAGES[id];
}
function openWords(b: Bld) {
  if (b.kind !== 'port') return POST_WORDS.open;
  return isWharf(game.town, b) ? WHARF_WORDS.open : POST_WORDS.port;
}
/** What the town gets. A roof for a god gives what his own power is, as whole as it would be here today. */
function givesOf(b: Bld, { id }: StageDef) {
  if (id !== 'godRoof' || !isGod(b.kind)) return wordsOf(b, id).gives;
  return POWER_LINES[b.kind](likesPlace(game.town, b.kind, b) ? 1 : 0.5);
}
// ---------- the large works ----------
/** What an aqueduct brings now, and after the next stage. */
function waterRows(b: Bld) {
  if (b.kind !== 'aqueduct') return '';
  const { town } = game;
  // With stone chosen the rows say what stone would bring.
  const isStone = choosesPiers(b) && materialNow() === 'stone';
  const asked = isStone ? { ...b, work: { ...b.work!, stone: true as const } } : b;
  const { done } = b.work!;
  const all = stagesOf(town, b).length;
  const name = Object.values(town.map.sights ?? {}).find(({ tile }) => tile === b.line![0])?.name;
  const row = (what: string, value: string) => `<div><dt>${what}</dt><dd>${value}</dd></div>`;
  const most = waterAt(town, asked, all);
  return html(
    name && `<p class="dim">${name}</p>`,
    '<dl>',
    row(LARGE_PANEL.brings, LARGE_PANEL.ofAll(waterAt(town, b, done), most)),
    done < all && row(LARGE_PANEL.after, LARGE_PANEL.ofAll(waterAt(town, asked, done + 1), most)),
    '</dl>',
  );
}
type AnyQuestion = { ask: string; answers: Record<string, { name: string; gives: string }> };
const questionOf = (id: string) => ({ ...BIG_QUESTIONS, ...GREAT_QUESTIONS })[id] as AnyQuestion;
/** The question of this stage. For the water each answer says what it would save today. */
export function questionHtml(b: Bld, { id, asks }: StageDef) {
  const chosen = answerNow(b, asks);
  const { ask: words, answers } = questionOf(id);
  return html(
    `<fieldset class="ask"><legend>${words}</legend>`,
    ...Object.entries(answers).map(([key, { name, gives }]) =>
      html(
        `<label><input type="radio" name="answer" value="${key}" data-change="answer-stage"${key === chosen ? ' checked' : ''}>`,
        `<span><b>${name}</b><small>${gives}</small>`,
        b.kind === 'aqueduct' &&
          `<small>${LARGE_PANEL.saves(firstPipeSaves(game.town, b, key as FirstPipe))}</small>`,
        '</span></label>',
      ),
    ),
    '</fieldset>',
  );
}
// ---------- the piers of the water bridge ----------
/** Where the land has rock, the bridge for the water can stand on stone. */
const choosesPiers = (b: Bld) =>
  !b.work!.running && hasRock(game.town) && stagesOf(game.town, b)[b.work!.done]?.id === 'waterBridge';
const materialNow = () => (answer === 'stone' ? 'stone' : 'timber');
const piersNow = (b: Bld) => pierOffers(game.town, b).find(({ material }) => material === materialNow())!;
function piersHtml(b: Bld) {
  return html(
    `<fieldset class="ask"><legend>${PIERS.ask}</legend>`,
    ...pierOffers(game.town, b).map(({ material, goods, water }) => {
      const good = material === 'stone' ? 'stone' : 'wood';
      const takes = PIERS.takes(loadsOf(Number(loadCount(goods[good] ?? 0))), GOOD_NAMES[good].toLowerCase());
      return html(
        `<label><input type="radio" name="answer" value="${material}" data-change="answer-stage"${material === materialNow() ? ' checked' : ''}>`,
        `<span><b>${PIERS[material]}</b><small>${takes}. ${PIERS.brings(water)}</small></span></label>`,
      );
    }),
    '</fieldset>',
  );
}
export function answerRow(b: Bld) {
  const { answer: now, god } = b.work!;
  const stage = stagesOf(game.town, b).find(
    ({ asks }) => asks && !(god && (asks as readonly string[]).includes(god)),
  );
  if (!now || !stage) return '';
  const { name, gives } = questionOf(stage.id).answers[now];
  return `<p class="answer"><b>${name}.</b> ${gives}</p>`;
}
/** The state of a great work in a few words, for the ledger. */
export function workState(b: Bld) {
  const { done, running } = b.work!;
  if (done === stagesOf(game.town, b).length) return WORK.finished;
  if (!running) return WORK.ready;
  return b.paused ? WORK.paused : ask.waiting(game.town, b) || WORK.works;
}

export function stageMark(i: number, name: string, work: Work, isShown: boolean) {
  const state = i < work.done ? 'done' : i === work.done ? 'now' : 'later';
  return html(
    `<li class="${state}"${state === 'now' ? ' aria-current="step"' : ''}>`,
    `<button data-do="look-stage" data-stage="${i}" aria-pressed="${isShown}" aria-label="${i + 1}. ${name}" title="${name}">`,
    `${i < work.done ? svg('check', 14) : i + 1}</button></li>`,
  );
}

/** The small picture beside the next stage. */
const SMALL = 0.4;
const pictureOfStage = (name: string) => pictureOfHall(name) ?? pictureOf(name);
/** A temple of the eight is laid from parts. */
function pictureOfGod(b: Bld) {
  const name = spriteName(game.view, game.town, b);
  const side = sideOf(game.view, game.town, b);
  const parts = [name, ...godLayers(game.town, b).map((layer) => `${layer}_${side}`)];
  return pictureOfAll(
    parts.join(),
    parts.map((part) => ({ name: part, at: [0, 0] })),
  );
}
/** The building as it stands when this stage is finished, seen from the same side as on the map. */
export function stagePicture(b: Bld, i: number, scale: number) {
  const work = { ...b.work!, done: i + 1, running: false };
  const { url, width, height } =
    b.kind === 'aqueduct'
      ? pictureOfAqueduct(i)
      : isGod(b.kind)
        ? pictureOfGod({ ...b, site: 0, work })
        : pictureOfStage(spriteName(game.view, game.town, { ...b, site: 0, work }));
  // A picture of the conduit is small already.
  const wanted = isTemple(b.kind) ? scale : Math.min(1, scale * 2);
  // The hall is wider than the panel.
  const size = Math.min(wanted, (scale < 1 ? 120 : 268) / width);
  return `<img src="${url}" alt="" width="${Math.round(width * size)}" height="${Math.round(height * size)}">`;
}

/** Rounded down, so that "2 of 2" always has a tick. */
const loadsThere = (units: number) => loadCount(Math.floor((units * 10) / LOAD) * (LOAD / 10));

/** Each row: what it is, what is there of what it takes, and a tick when that is enough. */
function needs(b: Bld, stage: StageDef, work: Work) {
  const { town } = game;
  const row = (name: string, value: string, enough: boolean, icon = '') =>
    `<div><dt>${icon && svg(icon)}${name}</dt><dd>${value}</dd>${mark(enough ? 'done' : 'open')}</div>`;
  const free = countWorkers(town) - filledJobs(town);
  const money = Math.floor(town.state.money);
  const isPaid = work.running || money >= stage.coins;
  const onCredit = !isPaid && money - stage.coins >= CREDIT;
  return html(
    row(
      WORK.coins,
      work.running ? WORK.paid : `${onCredit ? `<small>${WORK.onCredit}</small> ` : ''}${coins(stage.coins)}`,
      isPaid,
      'coin',
    ),
    ...ALL_GOODS.filter((good) => stage.goods[good]).map((good) => {
      const wanted = stage.goods[good]!;
      // While it runs only what the carts have brought counts.
      const there = work.running ? (work.got[good] ?? 0) : withinReach(town, doorsOf(town, b), good);
      const all = loadsOf(Number(loadCount(wanted)));
      return row(
        GOOD_NAMES[good],
        `${loadsThere(Math.min(there, wanted))} of ${all}`,
        there >= wanted,
        GOOD_ICONS[good],
      );
    }),
    row(
      WORK.hands,
      String(work.second ? 2 * stage.hands : stage.hands),
      (work.running && (work.crew ?? b.staffed)) || free >= stage.hands,
      'hand',
    ),
    `<div><dt>${svg('month')}${WORK.time}</dt><dd>${work.running ? WORK.timeLeft(monthsLeft(b)) : months(stage.months)}</dd></div>`,
  );
}

function startButton(b: Bld, stage: StageDef) {
  // The ground gets ready first, and nothing can begin.
  if (b.site) return html(stateLine(b), progress(1 - b.site / SITE_TICKS[BUILDINGS[b.kind].size]));
  const isPoor = game.town.state.money - stage.coins < CREDIT;
  const isOpen = !!stage.asks && !stage.asks.includes(answer);
  const why = refused || (isPoor ? WORK.tooPoor : '');
  return html(
    isGoalGone(game.town, b) && `<p class="warn">${SAGA_WORDS.goalGone}</p>`,
    why && `<p class="warn">${why}</p>`,
    `<button class="main" data-do="start-stage" data-id="${b.id}"${isPoor || isOpen ? ' disabled' : ''}>${isOpen ? LARGE_PANEL.choose : WORK.start}</button>`,
  );
}

const beamChoice = () =>
  html(
    `<fieldset><legend>${WORK.beam}</legend>`,
    ...(Object.keys(BEAM_NAMES) as BeamName[]).map(
      (name) =>
        `<label><input type="radio" name="beam" value="${name}" data-change="beam"${name === beam ? ' checked' : ''}>${BEAM_NAMES[name].label}</label>`,
    ),
    `<p class="beam">${WORK.painted[beam]}</p></fieldset>`,
  );

onAction({
  'look-stage': (button) => {
    looksAt = Number(button.dataset.stage);
    commands.refresh();
  },
  beam: (input) => {
    beam = (input as HTMLInputElement).value as BeamName;
    commands.refresh();
  },
  'answer-stage': (input) => {
    answer = (input as HTMLInputElement).value;
    commands.refresh();
  },
  'start-stage': (button) => {
    const id = Number(button.dataset.id);
    const b = game.town.bld(id);
    if (!b?.work) return;
    const isOpening = stagesOf(game.town, b)[b.work.done]?.id === 'opening';
    looksAt = undefined;
    const { asks } = stagesOf(game.town, b)[b.work.done] ?? {};
    refused = game.town.startStage(id, isOpening ? beam : undefined, answerNow(b, asks) || undefined);
    commands.refresh();
  },
});

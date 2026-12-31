// The panel about the theatre. First the year: four days in one row, and a click on a day opens what it can be. The stages
// stand above it as at every great work, and a click on the next one shows what it brings and what it still lacks.
import { GOOD_NAMES, loadCount, loadsOf, MONTH_NAMES, months, number, STAGES, WORK } from '../data/text';
import { PROGRAMME } from '../data/text/theatre';
import {
  FIRST_PROGRAMME,
  type Programme,
  type Seats,
  SHOW_MONTHS,
  SHOWS,
  type Show,
  THEATRE,
  theatreStages,
} from '../data/theatre';
import { MONTH } from '../data/year';
import { setShow, showOffer, showToday, streetHopes } from '../sim/shows';
import { countWorkers, filledJobs } from '../sim/staff';
import { theatreOf, theatreProgress } from '../sim/theatre';
import type { Bld, Good, Performance } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { play } from './sound';
import { stagePicture } from './work';
import { handsHtml, lateHtml, monthsLeft } from './workHands';
import { pauseButton, progress, stateLine } from './workplace';

/** The month whose day is open. */
let openDay: number | undefined;
/** The stage that he looks at in place of the year. */
let shownStage: number | undefined;
let answer = '';
let refused = '';
export const forgetTheatre = () => {
  openDay = undefined;
  shownStage = undefined;
  answer = '';
  refused = '';
};

type Today = NonNullable<ReturnType<typeof showToday>>;
type Stages = NonNullable<ReturnType<typeof theatreProgress>>;
type StageNow = Stages[number];

export function theatreHtml(b: Bld) {
  const { town } = game;
  const today = showToday(town);
  const seats = answer === 'wood' || answer === 'stone' ? (answer as Seats) : undefined;
  const stages = theatreProgress(town, seats);
  if (!today || !stages) return `<h1>${PROGRAMME.title}</h1>`;
  const { done, running } = b.work!;
  const stage = shownStage ?? (done ? undefined : 0);
  return html(
    `<h1>${PROGRAMME.title}</h1>`,
    `<ol class="stages" style="--n:${stages.length}" aria-label="${WORK.stageOf(Math.min(done + 1, stages.length), stages.length)}">`,
    ...stages.map((one, i) => stageMark(one, i, i === (stage ?? -1), i === done)),
    '</ol>',
    running && stateLine(b, WORK.works),
    running && progress(1 - b.work!.ticksLeft / (stages[done].months * MONTH)),
    stage === undefined ? yearHtml(today) : stageHtml(b, stages[stage], stage, today),
    running && pauseButton(b),
  );
}

// ---------- the year ----------
/** What a day will be: a show, nothing, or what the street hopes for when the time comes. */
const iconOf = (choice: Programme) =>
  ({ play: 'mask', nothing: 'free', street: 'hope' })[choice as string] ?? choice;
/** The how manieth of its kind a show would be, with the days of the programme that come before it. */
function runOf(today: Today, month: number, show: Show) {
  const own = today.days.find((day) => day.month === month)!;
  const before = today.days.filter((day) => day.show === show && day.tick < own.tick).length;
  return Math.min(THEATRE.turnout.length, (showOffer(game.town, month, show)?.run ?? 1) + before);
}

function yearHtml(today: Today) {
  const { days, last, annualCost } = today;
  const hope = streetHopes(game.town);
  const waits = days.find((day) => day.waits)?.waits;
  const isStreet = days.some(({ choice }) => choice === 'street');
  const day = days.find(({ month }) => month === openDay);
  return html(
    // The row stays where it is when a day opens below it.
    `<div class="year">${days.map((one) => dayHtml(today, one)).join('')}</div>`,
    // What it hopes for matters only as long as it can have it.
    waits
      ? `<p${waits === 'road' ? ' class="warn"' : ''}>${PROGRAMME.waits[waits]}</p>`
      : !day && `<p>${PROGRAMME.hopes(hope.show)} ${hope.why}</p>`,
    refused && `<p class="warn">${refused}</p>`,
    day && treatsHtml(today, day),
    !isStreet && !day && `<button data-do="street-chooses">${svg('hope')}${PROGRAMME.letStreet}</button>`,
    `<dl><div><dt>${PROGRAMME.cost}</dt><dd>${isStreet ? PROGRAMME.upTo(annualCost) : PROGRAMME.coins(annualCost)}</dd></div></dl>`,
    last && lastHtml(last),
  );
}
function dayHtml(today: Today, { month, choice, show, booked }: Today['days'][number]) {
  // The troupe is on its way, so the show has a name now.
  const known = booked && show !== 'nothing' ? show : choice;
  const run = known === 'nothing' || known === 'street' ? 1 : runOf(today, month, known);
  return html(
    `<button class="${known === 'nothing' ? 'free' : ''}" data-do="show-day" data-month="${month}" aria-pressed="${month === openDay}" aria-label="${MONTH_NAMES[month - 1]}: ${PROGRAMME.short[known]}">`,
    `<small>${MONTH_NAMES[month - 1].slice(0, 3)}</small>${svg(iconOf(known), 22)}<b>${PROGRAMME.short[known]}</b>`,
    run > 1 && `<em>${PROGRAMME.fills[run - 1]}</em>`,
    '</button>',
  );
}
/** Each treat says the one thing that the others do not give. */
function treatsHtml(today: Today, { month, choice, booked }: Today['days'][number]) {
  const row = (one: Programme, price: string, says: string, isHoped = false) =>
    html(
      `<button class="flat" data-do="choose-show" data-month="${month}" data-show="${one}" aria-pressed="${one === choice}"${booked ? ' disabled' : ''}>`,
      `${svg(iconOf(one))}<b>${PROGRAMME.names[one]}${isHoped ? ` <i class="hoped">${PROGRAMME.hoped}</i>` : ''}</b><b>${price}</b><small>${says}</small></button>`,
    );
  const shows = (Object.keys(SHOWS) as Show[]).map((show) => {
    const offer = showOffer(game.town, month, show);
    if (!offer) return '';
    const says = {
      play: PROGRAMME.play(offer.joy),
      mime: PROGRAMME.mime(offer.guests),
      reading: PROGRAMME.reading,
    };
    const run = runOf(today, month, show);
    const fewer = run > 1 ? ` ${PROGRAMME.fills[run - 1]}.` : '';
    return row(show, String(offer.coins), `${says[show]}${fewer}`, offer.isHoped);
  });
  return html(
    booked && `<p class="dim">${PROGRAMME.booked}</p>`,
    `<div class="treats" role="group" aria-label="${MONTH_NAMES[month - 1]}">`,
    row('street', '', PROGRAMME.street),
    ...shows,
    row('nothing', '', PROGRAMME.nothing),
    '</div>',
    `<p class="dim">${PROGRAMME.effect}</p>`,
  );
}
function lastHtml(last: Performance) {
  const month = MONTH_NAMES[Math.floor(last.tick / MONTH + 2) % 12];
  return `<section><h2>${PROGRAMME.last}</h2><p>${PROGRAMME.was(last, month)}</p></section>`;
}

// ---------- a stage ----------
function stageMark({ id, done }: StageNow, i: number, isShown: boolean, isNext: boolean) {
  const { name } = STAGES[id];
  return html(
    `<li class="${done ? 'done' : isNext ? 'now' : 'later'}"${isNext ? ' aria-current="step"' : ''}>`,
    `<button data-do="theatre-stage" data-stage="${i}" aria-pressed="${isShown}" aria-label="${i + 1}. ${name}" title="${name}">${done ? svg('check', 14) : i + 1}</button></li>`,
  );
}
function stageHtml(b: Bld, stage: StageNow, i: number, { statue, front }: Today) {
  const { done } = b.work!;
  const isNext = i === done && !stage.active;
  // Wood or stone: before he says it, nobody knows the price.
  const isOpen = isNext && i === 1 && !answer;
  const { name, gives } = isOpen ? PROGRAMME.seats(THEATRE.floors[2]) : STAGES[stage.id];
  return html(
    // Small beside the next stage, where a question and the price still come. Large where he only looks.
    !(isNext || stage.active) && `<figure data-key="${stage.id}">${stagePicture(asBuilt(b), i, 1)}</figure>`,
    `<div class="stage${isNext || stage.active ? ' now' : ''}"><h2>${name}</h2><p>${gives}</p>${isNext || stage.active ? stagePicture(asBuilt(b), i, 0.4) : ''}</div>`,
    i === 2 && statue && `<p>${PROGRAMME.statue(statue)}</p>`,
    i === 3 && front && `<p>${PROGRAMME.front(front)}</p>`,
    // More seats than people who can walk here: he hears it before the question and the price.
    isNext && stage.far && `<p>${stage.far}</p>`,
    isNext && questionHtml(b, stage),
    stage.active && lacksHtml(b, stage),
    stage.active && lateHtml(b),
    stage.active && handsHtml(b),
    isNext && !isOpen && lacksHtml(b, stage),
    isNext && startHtml(stage),
    done > 0 && `<button class="link" data-do="theatre-year">${PROGRAMME.back}</button>`,
  );
}
/** What the choice between wood and stone costs, or what an honour looks like. */
function aboutAnswer(b: Bld, one: string) {
  if (one !== 'wood' && one !== 'stone')
    return PROGRAMME.answers[one as keyof typeof PROGRAMME.answers] ?? PROGRAMME.family;
  const { coins, goods } = theatreStages(b.theatre!.back, one)[1];
  const loads = (Object.keys(goods) as Good[]).map((good) =>
    PROGRAMME.load(allLoads(goods[good]!), GOOD_NAMES[good]),
  );
  return PROGRAMME.bill(coins, loads);
}
const allLoads = (units: number) => loadsOf(Number(loadCount(units)));
/** With the seats that he chooses now, so that wood and stone can be compared by eye. */
const asBuilt = (b: Bld): Bld => ({
  ...b,
  theatre: { ...b.theatre!, seats: b.theatre!.seats ?? (answer === 'stone' ? 'stone' : 'wood') },
});
function questionHtml(b: Bld, { question, answers }: StageNow) {
  if (!answers.length) return '';
  return html(
    `<fieldset class="ask"><legend>${question}</legend>`,
    ...answers.map(
      (one) =>
        `<label><input type="radio" name="theatre" value="${one.answer}" data-change="theatre-answer"${one.answer === answer ? ' checked' : ''}><span><b>${one.name}</b><small>${aboutAnswer(b, one.answer)}</small></span></label>`,
    ),
    '</fieldset>',
  );
}
/** Only what is missing stands open. What is ready is one line. */
function lacksHtml(b: Bld, stage: StageNow) {
  const { town } = game;
  const free = countWorkers(town) - filledJobs(town);
  const goods = Object.keys(stage.goods) as Good[];
  const short = (good: Good) => stage.shortInTown[good] ?? 0;
  const ready = [
    ...(stage.active ? [] : stage.short ? [] : [WORK.coins]),
    ...goods.filter((good) => !short(good)).map((good) => GOOD_NAMES[good]),
    ...(stage.active || free < stage.hands ? [] : [WORK.hands]),
  ];
  const row = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
  const there = (good: Good) => loadCount(stage.goods[good]! - short(good));
  const rows = html(
    stage.short > 0 && row(PROGRAMME.missing, PROGRAMME.coins(Math.ceil(stage.short))),
    ...goods
      .filter(short)
      .map((good) => row(GOOD_NAMES[good], PROGRAMME.of(there(good), allLoads(stage.goods[good]!)))),
    !stage.active && free < stage.hands && row(WORK.hands, PROGRAMME.of(String(free), String(stage.hands))),
    stage.lacksPeople > 0 &&
      row(PROGRAMME.people, PROGRAMME.of(number(stage.people - stage.lacksPeople), number(stage.people))),
    row(WORK.time, stage.active ? WORK.timeLeft(monthsLeft(game.town.bld(b.id)!)) : months(stage.months)),
  );
  return html(
    rows && `<dl>${rows}</dl>`,
    ready.length > 0 && `<p class="state">${svg('check', 16)}${PROGRAMME.ready(ready)}</p>`,
  );
}
function startHtml(stage: StageNow) {
  const isOpen = stage.answers.length > 0 && !stage.answers.some((one) => one.answer === answer);
  const cannot = stage.lacksPeople > 0 || stage.short > 0;
  return html(
    refused && `<p class="warn">${refused}</p>`,
    `<button class="main" data-do="start-theatre"${isOpen || cannot ? ' disabled' : ''}>${isOpen && stage.id !== 'stageWall' && stage.id !== 'firstNight' ? PROGRAMME.choose : PROGRAMME.pay(stage.coins)}</button>`,
  );
}

const refresh = () => commands.refresh();
function choose(month: number, show: Programme) {
  refused = setShow(game.town, month, show);
  if (!refused) play('place');
}
onAction({
  'show-day': (button) => {
    const month = Number(button.dataset.month);
    openDay = openDay === month ? undefined : month;
    refused = '';
    refresh();
  },
  'choose-show': (button) => {
    choose(Number(button.dataset.month), button.dataset.show as Programme);
    refresh();
  },
  /** The street has the year again, as on the first day. One step for Undo. */
  'street-chooses': () => {
    const { town } = game;
    town.beginStroke();
    SHOW_MONTHS.forEach((month, i) => {
      choose(month, FIRST_PROGRAMME[i]);
    });
    town.endStroke();
    refresh();
  },
  'theatre-stage': (button) => {
    const stage = Number(button.dataset.stage);
    const hasYear = !!theatreOf(game.town)?.work?.done;
    shownStage = shownStage === stage && hasYear ? undefined : stage;
    openDay = undefined;
    refused = '';
    refresh();
  },
  'theatre-year': () => {
    shownStage = undefined;
    refresh();
  },
  'theatre-answer': (input) => {
    answer = (input as HTMLInputElement).value;
    refresh();
  },
  'start-theatre': () => {
    const b = theatreOf(game.town);
    if (!b) return;
    refused = game.town.startStage(b.id, undefined, answer || undefined);
    if (!refused) {
      answer = '';
      shownStage = undefined;
      play('place');
    }
    refresh();
  },
});

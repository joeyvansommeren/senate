// The panel of a great work: its stages, the one reason why it waits with one button, what the stage takes, and when we build.

import { familyName } from '../data/families';
import { LOAD } from '../data/goods';
import { CAMP, GREAT_ARCH, type Great, type GreatStage, PEACE } from '../data/greatWorks';
import {
  ACTIONS,
  BUILDING_NAMES,
  coins,
  GOOD_ICONS,
  GOOD_NAMES,
  loadCount,
  loadsOf,
  months,
  PARTNER_NAMES,
  STAGES,
  WORK,
} from '../data/text';
import { COLOUR_NAMES, CIRCUS_WORDS as circus } from '../data/text/circus';
import { GOD_NAMES } from '../data/text/gods';
import { GREAT_FOR, GREAT_WORDS, GREAT_PANEL as words } from '../data/text/greatWorks';
import { STONE } from '../data/text/stone';
import { partnersOf } from '../data/trade';
import { MONTH } from '../data/year';
import { wayBelowArch } from '../sim/arch';
import { floorsServed, loadOf } from '../sim/errands';
import { bidsSaved, shareOfForum } from '../sim/forum';
import { drinks, idleFountains, overflowGives, tooLittleForBaths } from '../sim/fountains';
import { dayOf, guestOf, thanksFor } from '../sim/games';
import { treesUnder } from '../sim/greatTrees';
import {
  campNear,
  greatStages,
  isFinished,
  isStaked,
  nextPlace,
  notHereYet,
  peopleAt,
  restOf,
  restSays,
  whyNotBegin,
  workIn,
} from '../sim/greatWorks';
import { doorsOf, dryPlaces } from '../sim/ground';
import { countPeople } from '../sim/homes';
import { homesNearBooks } from '../sim/library';
import { landingsInLight } from '../sim/lighthouse';
import { goodOfYard } from '../sim/marble';
import { waterPost } from '../sim/posts';
import { makesNow, quarryWait } from '../sim/quarry';
import { gladHomes, partiesOf, priceOfRaces } from '../sim/races';
import { kindsOf } from '../sim/story/facts';
import { homesByHour } from '../sim/sundial';
import { giftOfTomb, houseOfTomb } from '../sim/tomb';
import type { Bld, Good, Kind, Partner, Work } from '../sim/types';
import { ask } from './ask';
import { asText, html, onAction } from './dom';
import { commands, game } from './game';
import { godHtml } from './gods';
import type { ToolName } from './groups';
import { mark, svg } from './icons';
import { nameOf } from './toolNames';
import { answerNow, answerRow, questionHtml, stageMark } from './work';
import { cartsHtml, pauseButton, progress } from './workplace';

/** Who makes a good of the town. The others come by trade only. */
const MAKERS: Partial<Record<Good, Kind>> = {
  stone: 'quarry',
  brick: 'brickyard',
  wood: 'forester',
  clay: 'claypit',
  pottery: 'kiln',
  wine: 'winePress',
  oil: 'olivePress',
};

export function greatHtml(b: Bld, looksAt: number | undefined, refused: string) {
  const { town } = game;
  const work = b.work!;
  const stages = greatStages(b);
  const shown = looksAt ?? work.done;
  const stage = stages[shown];
  const head = html(
    `<h1>${work.god ? words.houseOf(BUILDING_NAMES[b.kind], GOD_NAMES[work.god]) : BUILDING_NAMES[b.kind]}</h1>`,
    `<ol class="stages" style="--n:${stages.length}" aria-label="${WORK.stageOf(Math.min(work.done + 1, stages.length), stages.length)}">`,
    ...stages.map(({ id }, i) => stageMark(i, STAGES[id].name, work, i === shown)),
    '</ol>',
  );
  if (!stage)
    return html(
      head,
      `<p class="state">${svg('check', 16)}${words.finished}</p>`,
      `<p>${GREAT_FOR[b.kind as Great]}</p>`,
      answerRow(b),
      godHtml(b),
      racesHtml(b),
      gamesHtml(b),
      givesNow(b),
      nextHtml(),
    );
  const about = `<div class="stage"><h2>${STAGES[stage.id].name}</h2><p>${STAGES[stage.id].gives}</p></div>`;
  const own = notHereYet(town, b).map((good) => GOOD_NAMES[good].toLowerCase());
  if (shown !== work.done) return html(head, about);
  if (work.running)
    return html(
      head,
      about,
      restHtml(b),
      progress(1 - work.ticksLeft / workIn(stage)),
      `<dl>${rows(b, stage)}</dl>`,
      answerRow(b),
      stage.master && `<p class="dim">${words.company(stage.master)}</p>`,
      cartsHtml(b),
      own.length > 0 && `<p class="dim">${words.later(own)}</p>`,
      whenHtml(b),
      pauseButton(b),
      godHtml(b),
      racesHtml(b),
      gamesHtml(b),
      givesNow(b),
    );
  const why = refused || whyNotBegin(town, b, answerNow(b, stage.asks));
  const needsCamp = !campNear(town, b);
  const dryBath = b.kind === 'fountainWall' ? tooLittleForBaths(town, b) : undefined;
  const trees = work.done ? 0 : treesUnder(town, b).length;
  return html(
    head,
    isStaked(b) && `<p>${GREAT_FOR[b.kind as Great]}</p><p class="state">${words.staked}</p>`,
    about,
    stage.asks && questionHtml(b, stage),
    `<dl>${rows(b, stage)}</dl>`,
    trees > 0 && `<p class="dim">${words.trees(trees)}</p>`,
    stage.master && `<p class="dim">${words.company(stage.master)}</p>`,
    why && `<p class="warn">${why}</p>`,
    dryBath !== undefined && `<p class="warn">${GREAT_WORDS.bathDry(dryBath)}.</p>`,
    needsCamp ? toolButton('camp') : startButton(b, why),
    own.length > 0 && `<p class="dim">${words.later(own)}</p>`,
    whenHtml(b),
    godHtml(b),
    racesHtml(b),
    gamesHtml(b),
    givesNow(b),
  );
}
const startButton = (b: Bld, why: string) =>
  `<button class="main" data-do="start-stage" data-id="${b.id}"${why ? ' disabled' : ''}>${words.begin}</button>`;
const toolButton = (tool: ToolName) =>
  ask.tools(game.town).includes(tool as never)
    ? `<button class="main" data-do="take" data-tool="${tool}">${svg(tool)}${ACTIONS.take(nameOf(tool))}</button>`
    : '';
const showButton = (id: number) =>
  `<button class="main" data-do="show-building" data-id="${id}">${svg('pin')}${ACTIONS.show}</button>`;

/** One cause and one button. */
function restHtml(b: Bld) {
  const { town } = game;
  const rest = restOf(town, b);
  if (!rest) return `<p class="state">${svg('check', 16)}${GREAT_WORDS.atWork(peopleAt(town, b))}</p>`;
  const camp = campNear(town, b);
  const maker = rest.good && MAKERS[rest.good];
  // A quarry whose rock is gone makes nothing.
  const hasMaker =
    !!maker && (maker === 'quarry' ? makesNow(town, rest.good!) : kindsOf(town, maker).length > 0);
  // Rock is left, and something stands in its way: that yard says what.
  const shut =
    rest.good === 'stone' && !hasMaker
      ? kindsOf(town, 'quarry').find(
          (one) => goodOfYard(town, one) === 'stone' && quarryWait(town, one).text === STONE.noWay,
        )
      : undefined;
  const button =
    rest.why === 'noCamp'
      ? toolButton('camp')
      : shut
        ? showButton(shut.id)
        : rest.why === 'street' || rest.why === 'campStreet'
          ? toolButton('street')
          : rest.why === 'campSite' && camp
            ? showButton(camp.id)
            : rest.why === 'hands'
              ? toolButton('plot')
              : rest.why === 'goods' && maker && !hasMaker
                ? toolButton(maker)
                : rest.why === 'goods'
                  ? `<button class="main" data-do="page" data-page="goods">${svg(GOOD_ICONS[rest.good!])}${ACTIONS.show}</button>`
                  : rest.why === 'coins'
                    ? `<button class="main" data-do="page" data-page="money">${svg('coin')}${ACTIONS.show}</button>`
                    : '';
  return html(`<p class="cause">${restSays(b, rest)}.</p>`, button);
}

function rows(b: Bld, stage: GreatStage) {
  const { town } = game;
  const work = b.work!;
  const row = (name: string, value: string, icon: string, isDone?: boolean) =>
    `<div><dt>${svg(icon)}${name}</dt><dd>${value}</dd>${isDone === undefined ? '' : mark(isDone ? 'done' : 'open')}</div>`;
  const all = Math.max(1, stage.loads.length);
  const paid = Math.round((stage.coins * (work.paid ?? 0)) / all);
  const people = work.running ? peopleAt(town, b) || Math.min(CAMP.builders, stage.hands) : stage.hands;
  return html(
    row(
      work.running ? words.paid : words.price,
      work.running ? words.ofAll(String(paid), coins(stage.coins)) : coins(stage.coins),
      'coin',
    ),
    ...(Object.entries(stage.goods) as [Good, number][]).map(([good, units]) => {
      const there = work.running ? (work.got[good] ?? 0) : 0;
      return row(
        GOOD_NAMES[good],
        work.running ? words.ofAll(loadCount(there), loadsOf(units / LOAD)) : loadsOf(units / LOAD),
        GOOD_ICONS[good],
        work.running ? there >= units : undefined,
      );
    }),
    row(words.hands, String(stage.hands), 'hand'),
    row(
      work.running ? words.left : words.lasts,
      months(work.running ? Math.ceil(work.ticksLeft / people / MONTH) : stage.months),
      'month',
    ),
  );
}

const WHENS = ['winter', 'free', 'first'] as const;
function whenHtml(b: Bld) {
  if (isFinished(b)) return '';
  const now = b.work!.when ?? 'free';
  return html(
    `<fieldset class="ask when"><legend>${words.when}</legend>`,
    ...WHENS.map(
      (when) =>
        `<label><input type="radio" name="when" value="${when}" data-change="build-when" data-id="${b.id}"${when === now ? ' checked' : ''}><span><b>${words.whens[when]}</b>${when === now ? `<small>${words.whenSays[when]}</small>` : ''}</span></label>`,
    ),
    '</fieldset>',
  );
}
/** What opens the place for the next one. Only a finished work says it: the others have enough to say. */
function nextHtml() {
  const { town } = game;
  const next = nextPlace(town);
  return next && `<p class="dim">${words.next(next.nth, next.people, countPeople(town))}</p>`;
}
/** What it does for the town today. */
function givesNow(b: Bld) {
  const { town } = game;
  const { done } = b.work!;
  const text =
    b.kind === 'fountainWall' && drinks(b)
      ? dryPlaces(town).has(b.id)
        ? words.dry
        : `${words.serves(loadOf(town, b.id), floorsServed(town, b))} ${words.gives(overflowGives(town, b))} ${words.evenings} ${words.idle(idleFountains(town).length)}`.trim()
      : b.kind === 'peaceAltar' && done >= PEACE.from
        ? words.quietFor(town.peace.size)
        : b.kind === 'greatArch' && done >= GREAT_ARCH.from
          ? !wayBelowArch(town, doorsOf(town, b))
            ? `${GREAT_WORDS.rest.street}.`
            : isFinished(b)
              ? words.toll
              : words.below
          : b.kind === 'forum' && shareOfForum(b)
            ? words.bids(bidsSaved(town, b), Math.round(shareOfForum(b) * 100))
            : b.kind === 'library' && isFinished(b)
              ? words.readers(homesNearBooks(town, b).length)
              : b.kind === 'roundTomb' && done
                ? tombNow(b)
                : b.kind === 'greatSundial' && isFinished(b)
                  ? words.hours(homesByHour(town).filter(({ at }) => at.baths !== undefined).length)
                  : b.kind === 'lighthouse' && isFinished(b)
                    ? b.work!.answer === 'ships'
                      ? waterPost(town)
                        ? words.light.ships
                        : words.light.noShips
                      : words.light.boats(landingsInLight(town, b.x, b.y).length)
                    : '';
  return text && `<p>${text}</p>`;
}
/** Whose it is, and what they give. */
function tombNow(b: Bld) {
  const house = houseOfTomb(game.town, b);
  if (!house) return words.tomb.gone;
  const coins = giftOfTomb(house);
  const gives = isFinished(b) ? (coins ? words.tomb.gives(coins) : words.tomb.poor) : '';
  return `${words.tomb.of(familyName(b.family!))} ${gives}`.trim();
}
/** Whom we invite on 1 May, and what the last ones left here. */
function gamesHtml(b: Bld) {
  if (b.kind !== 'amphitheatre' || !b.work!.done) return '';
  const { town } = game;
  const { last } = b.games ?? {};
  const now = guestOf(town, b) ?? 'nobody';
  const { coins, strangers } = dayOf(b);
  const choice = (value: Partner | 'nobody', name: string, says: string) =>
    `<label><input type="radio" name="guests" value="${value}" data-change="invite-guests" data-id="${b.id}"${value === now ? ' checked' : ''}><span><b>${name}</b>${value === now ? `<small>${says}</small>` : ''}</span></label>`;
  return html(
    `<section class="races"><h2>${words.games.day}</h2>`,
    last && `<p class="dim">${words.games.last(PARTNER_NAMES[last.partner], last.strangers, last.sales)}</p>`,
    last && thanksFor(town, last.partner) && `<p>${words.games.thanks(PARTNER_NAMES[last.partner])}</p>`,
    `<fieldset class="ask when"><legend>${words.games.who}</legend>`,
    ...partnersOf(town.map).map((one) => choice(one, PARTNER_NAMES[one], words.games.says(coins, strangers))),
    choice('nobody', words.games.none, words.games.noneSays),
    '</fieldset></section>',
  );
}
/** The day of the circus: who drives for which colour, who has a seat, and whether there are races at all. */
function racesHtml(b: Bld) {
  if (b.kind !== 'circus' || !b.work!.done) return '';
  const { town } = game;
  const { last, off } = b.races ?? {};
  const homes = kindsOf(town, 'plot').filter(({ live }) => live).length;
  const choice = (value: 'on' | 'off', name: string, says: string, isNow: boolean) =>
    `<label><input type="radio" name="races" value="${value}" data-change="hold-races" data-id="${b.id}"${isNow ? ' checked' : ''}><span><b>${name}</b>${isNow ? `<small>${says}</small>` : ''}</span></label>`;
  return html(
    `<section class="races"><h2>${circus.day}</h2><dl>`,
    ...partiesOf(town, b).map(({ colour, who, homes, hasSeats }) =>
      html(
        `<div><dt><i class="cloth ${colour}" aria-hidden="true"></i>${COLOUR_NAMES[colour]}</dt>`,
        `<dd>${asText(homes.length ? who : circus.guests(who))}<small>${homes.length ? (hasSeats ? circus.seats : circus.bank) : circus.visitors}</small></dd></div>`,
      ),
    ),
    '</dl>',
    `<p>${circus.reach(gladHomes(town, b).size, homes)}</p>`,
    last && `<p class="dim">${circus.last(COLOUR_NAMES[last.won], last.homes)}</p>`,
    `<fieldset class="ask when"><legend>${circus.when}</legend>`,
    choice('on', circus.on, circus.onSays(priceOfRaces(b)), !off),
    choice('off', circus.off, circus.offSays, !!off),
    '</fieldset></section>',
  );
}
onAction({
  'invite-guests': (input) => {
    const { value, dataset } = input as HTMLInputElement;
    game.town.inviteGuests(Number(dataset.id), value as Partner | 'nobody');
    commands.refresh();
  },
  'hold-races': (input) => {
    const { value, dataset } = input as HTMLInputElement;
    game.town.holdRaces(Number(dataset.id), value === 'on');
    commands.refresh();
  },
  'build-when': (input) => {
    const { value, dataset } = input as HTMLInputElement;
    game.town.buildWhen(Number(dataset.id), value === 'free' ? undefined : (value as Work['when'] & string));
    commands.refresh();
  },
});

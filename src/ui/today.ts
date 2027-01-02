import { FIRE_TROUBLE, GUIDE_WORDS, RANK_PAGE, TODAY_WORDS, WALL } from '../data/text';
import { SCREEN } from '../data/text/screen';
import { aimGoals, aimNow } from '../sim/aim';
import { fireStage, hasRoof, heatStep } from '../sim/fire';
import { openSteps } from '../sim/rankActs';
import { paintedWords } from '../sim/story/wall';
import type { Bld } from '../sim/types';
import { ask } from './ask';
import { nameOfPlace } from './buildingName';
import { LITTLE_FOOD, nearestGoal } from './conclusions';
import { $, asText, html, onAction } from './dom';
import { eliteGiftPanel } from './elite';
import { commands, game } from './game';
import { dueOf, shortLine } from './goals';
import { causeOf } from './home';
import { svg } from './icons';
import { foodNow } from './numbers';
import { aimPanel } from './ownAim';
import { patronPanel } from './patron';
import { type PromiseLine, promiseDate, promises } from './promises';
import { gardenWaits, roofWarning } from './roofWarning';
import { homeWishesNow, troublesNow } from './troubles';
import { withdrawnPrice } from './withdrawnPrice';

const line = (text: string, action: string, sign = 'next') =>
  `<button class="flat item" ${action}><span>${asText(text)}</span>${svg(sign, 16)}</button>`;
const page = (name: string) => `data-do="page" data-page="${name}"`;
function waiting(one: PromiseLine) {
  const date = promiseDate(one, game.town);
  return `<button class="flat item promise" ${one.action}><span data-compact="${asText(one.compact ?? '')}">${asText(one.what)}</span>${date ? `<b>${date}</b>` : svg('next', 16)}</button>`;
}
let showAll = false;
let lastTown: typeof game.town | undefined;
onAction({
  'more-trouble': () => {
    showAll = !showAll;
    commands.refresh();
  },
});
function troubleLines() {
  const { town } = game;
  const food = foodNow(town);
  const troubles = troublesNow();
  const hunger = troubles.find((one) => one.why === 'hungry');
  const fire = town.bld(town.state.freePlay?.fire?.id);
  const stage = fire && fireStage(town, fire);
  const hot = town.state.blds
    .filter((b) => b !== fire && hasRoof(b) && heatStep(b.heat) >= 2)
    .sort((a, b) => b.heat! - a.heat!);
  const way = (b: Bld) => `data-do="show-building" data-id="${b.id}"`;
  // What burns, or may burn next, goes before all that can wait for a month.
  const dangers = [
    fire &&
      stage &&
      line(
        SCREEN.at(FIRE_TROUBLE[stage], nameOfPlace(town, fire)),
        `data-do="trouble" data-trouble="fire ${stage}"`,
        'pin',
      ),
    hot.length > 0 && line(SCREEN.hot(hot.length, nameOfPlace(town, hot[0])), way(hot[0]), 'pin'),
    ...troubles
      .filter(({ about }) => about === 'fleet')
      .map(({ text, key }) => line(text, `data-do="trouble" data-trouble="${asText(key)}"`, 'pin')),
  ].filter(Boolean);
  const rows = [
    ...dangers,
    hunger && line(hunger.text, `data-do="trouble" data-trouble="${asText(hunger.key)}"`, 'pin'),
    food !== undefined &&
      food <= LITTLE_FOOD &&
      line(food ? TODAY_WORDS.food(food) : TODAY_WORDS.noFood, page('food')),
    town.state.money < 0 && line(TODAY_WORDS.debt(-Math.floor(town.state.money)), page('money')),
    ...troubles
      .filter((one) => one !== hunger && one.about !== 'fleet' && !one.key.startsWith('fire '))
      .map(({ text, key, about, ids }) => {
        // Only blame a supplier if every affected home points to it.
        const home = about === 'home' && town.bld(ids[0]);
        const cause = home && causeOf(home);
        if (
          cause &&
          cause.show !== undefined &&
          ids.every((id) => {
            if (id === ids[0]) return true;
            const other = town.bld(id);
            if (!other) return false;
            const reason = causeOf(other);
            return reason.show === cause.show && reason.text === cause.text;
          })
        )
          return line(
            SCREEN.cause(text, cause.text),
            `data-do="show-building" data-id="${cause.show}"`,
            'pin',
          );
        return line(text, `data-do="trouble" data-trouble="${asText(key)}"`, 'pin');
      }),
  ].filter(Boolean);
  const wishes = homeWishesNow();
  const shown = dangers.length + 2;
  return html(
    rows.length > 0 && `<h3>${SCREEN.trouble}</h3>`,
    ...rows.slice(0, showAll ? undefined : shown),
    rows.length > shown &&
      line(
        showAll ? SCREEN.fewer : SCREEN.more(rows.length - shown),
        `data-do="more-trouble" aria-expanded="${showAll}"`,
        showAll ? 'up' : 'down',
      ),
    wishes.length > 0 && `<h3>${SCREEN.wishes}</h3>`,
    ...wishes.map(({ text, key }) => line(text, `data-do="trouble" data-trouble="${asText(key)}"`, 'pin')),
  );
}
function messages() {
  const { town } = game;
  if (town.isTest) return '';
  const withdrawn = withdrawnPrice(town);
  const last = ask
    .wall(town)
    .filter((n) => n !== withdrawn?.end && !gardenWaits(town, n))
    .slice(-3)
    .reverse();
  return html(
    '<section class="letters">',
    last.length > 0 && `<h3>${SCREEN.letters}</h3>`,
    ...last.map((n) =>
      line(
        n === withdrawn?.original
          ? withdrawn.words
          : (roofWarning(town, n) ??
              (n.key === 'quayWinter' || n.key.startsWith('winterRoad-')
                ? ask.noticeNow(town, n)
                : paintedWords(town, n))),
        n.place === undefined ? 'data-do="wall"' : `data-do="show-place" data-place="${n.place}"`,
        n.place === undefined ? 'next' : 'pin',
      ),
    ),
    line(WALL.title, 'data-do="wall"', 'ledger'),
    '</section>',
  );
}
export function todayPanel() {
  const { town } = game;
  if (lastTown !== town) {
    showAll = false;
    lastTown = town;
  }
  const waits = promises(town);
  const family = patronPanel() ?? eliteGiftPanel() ?? aimPanel();
  const goals = aimNow(town) ? aimGoals(town) : ask.goals(town);
  const nearest = nearestGoal(
    goals.filter((g) => !g.atMost && !g.gone).map((g) => ({ ...g, due: dueOf(g) })),
  );
  const free =
    town.state.freePlay && !town.state.freePlay.scenario && !town.state.freePlay.saga && !goals.length;
  const steps = free ? openSteps(town) : [];
  const rows = steps.map(
    (s) => `<span>${RANK_PAGE.steps[s.what]}</span><small>${GUIDE_WORDS.countOf(s.now, s.wants)}</small>`,
  );
  if (free && !rows.length) {
    const deed = ask.deedsOf(town).find((d) => !d.isDone);
    if (deed) rows.push(`<span>${SCREEN.deeds[deed.id as keyof typeof SCREEN.deeds] ?? deed.name}</span>`);
  }
  const goal = nearest ? shortLine(nearest) : rows[0];
  const pinned = goal && `<button class="flat aim" data-do="page" data-page="goals">${goal}</button>`;
  const guideGoals = $('guide').querySelector<HTMLElement>('.goals.rank, [data-do=goals]');
  const shown = !!guideGoals?.offsetHeight && !guideGoals.closest('[hidden]');
  const body = () =>
    html(
      waits.length || family ? `<h3>${SCREEN.waits}</h3>` : '',
      ...waits.map(waiting),
      family && line(family.title, 'data-do="fold-guide" data-open="true"'),
      troubleLines(),
      !shown && rows.length > 1 && `<h3>${GUIDE_WORDS.goals}</h3>`,
      ...(!shown ? rows.slice(1).map((row) => `<div class="aim">${row}</div>`) : []),
      messages(),
    );
  return { body, pinned: shown ? '' : pinned, footer: html(waits[0] && waiting(waits[0]), pinned) };
}

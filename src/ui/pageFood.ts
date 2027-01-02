// The page "Food": do we reach the next harvest? In June also: who goes to the fields?
import { box as boxLog } from '../blackbox/box';
import { FOOD_KINDS } from '../data/freePlay';
import { FARM, LOAD } from '../data/goods';
import { PEOPLE_PER_FLOOR } from '../data/homes';
import { FOOD_PAGE, LEDGER, loadCount, loadsOf, months, WINTER_WORDS } from '../data/text';
import { REPORT } from '../data/text/screen';
import { today } from '../sim/calendar';
import { stillHungry } from '../sim/doorShop';
import { isForecastNew } from '../sim/farms';
import { countsOf, yearOf } from '../sim/fieldWork';
import { floorsOfFields } from '../sim/food';
import { foodUnits } from '../sim/goods';
import { countFloors, countPeople } from '../sim/homes';
import { isWinterBreak } from '../sim/levelRules';
import { sawForecast } from '../sim/story';
import type { Bld, Forecast, Kind, Policy } from '../sim/types';
import { foodSays } from './conclusions';
import { html, onAction } from './dom';
import { forecastNow } from './forecast';
import { commands, game } from './game';
import { type PageHtml, placeRow } from './ledger';
import { foodNow } from './numbers';

export function foodPage(): PageHtml {
  const { town } = game;
  const hungry = town.state.blds.filter(stillHungry);
  const farms = town.state.blds.filter((b) => b.kind === 'farm');
  return {
    says: foodSays({
      people: countPeople(town),
      food: foodNow(town) ?? 0,
      month: today(town).month,
      harvest: farms.length && town.state.story ? [FARM.cutIn[0], FARM.cutIn[1]] : undefined,
    }),
    body: html(
      isWinterBreak(town) && `<p class="dim">${WINTER_WORDS.carts}</p>`,
      hungry.length > 0 &&
        `<button class="flat item" data-do="show-building" data-id="${hungry[0].id}">${REPORT.hunger(hungry.length)}</button>`,
      foodTable(farms),
      harvestHtml(),
    ),
  };
}

function foodTable(farms: Bld[]) {
  const { town } = game;
  const first = (...kinds: Kind[]) => {
    const places = town.state.blds.filter((b) => kinds.includes(b.kind));
    const food = (b: Bld) => (b.stock.grain ?? 0) + (b.stock.bread ?? 0);
    return places.sort((a, b) => food(b) - food(a))[0];
  };
  const cell = (words: string) => [`<td>${words}</td>`];
  const floors = countFloors(town);
  // The same units that the months in the top bar come from: a floor eats one unit a month.
  const units = foodUnits(town);
  const loadsIn = (n: number) => loadsOf(Number(loadCount(Math.floor(n)).replace(/,/g, '')));
  const isFree = !!town.state.freePlay;
  // A field a little larger than the town needs is enough. More people than there are would say nothing.
  const fed = Math.min(countPeople(town), Math.floor(floorsOfFields(town)) * PEOPLE_PER_FLOOR);
  return html(
    '<table class="facts"><tbody>',
    placeRow(FOOD_PAGE.store, cell(loadsIn(units)), first('granary', 'family')),
    floors > 0 && placeRow(FOOD_PAGE.eaten, cell(FOOD_PAGE.aMonth(loadsIn(floors))), first('food')),
    (isFree || farms.length > 0) &&
      floors > 0 &&
      placeRow(
        isFree ? FOOD_PAGE.land : FOOD_PAGE.fields,
        cell(FOOD_PAGE.fed(fed, countPeople(town))),
        farms[0] ?? first(...FOOD_KINDS),
      ),
    '</tbody></table>',
  );
}

// ---------- who goes to the fields ----------
/** The months of this year in which a harvest can still ask the town for help. After them there is nothing to ask. */
function harvestsLeft(): number[] {
  const { town } = game;
  const { month } = today(town);
  const farms = town.state.blds.filter((b) => (b.kind === 'farm' || b.kind === 'farmhouse') && !b.site);
  const asks = farms.flatMap((b) =>
    b.kind === 'farm'
      ? FARM.cutIn
      : // Whatever he has answered before: with "work" no farmhouse gets help.
        yearOf(countsOf(town, b.id), true)
          .filter(({ helpers }) => helpers)
          .map((one) => one.month),
  );
  return asks.filter((one) => one >= month);
}
const canAsk = () => harvestsLeft().length > 0;
/** Begin early, so that the answer is there when the player opens the page in June. */
export function prepareForecast() {
  if (harvestsLeft().includes(today(game.town).month)) forecastNow();
}

/** What the player sees of one answer. */
const shown = ({ grain, months: food, pisae }: Forecast) => [
  loadsOf(Math.round(grain)),
  months(Math.floor(food)),
  Math.floor(pisae),
];

/** The question comes only when its two answers are there and differ. */
function harvestHtml() {
  if (!canAsk()) return '';
  const cast = forecastNow();
  if (!cast) return '';
  // In June the guide waits until the player has seen it, also when the ledger was open already.
  if (isForecastNew(game.town)) boxLog.change(() => sawForecast(game.town));
  if (shown(cast.help).join() === shown(cast.work).join()) return '';
  const { policy, story } = game.town.state;
  // After its date the order is over, and nothing goes to Pisae for it.
  const order = story?.order && story.goals.order !== 'lost' && story.goals.order !== 'done' && story.order;
  const head = [LEDGER.grain, LEDGER.december, order && LEDGER.pisae].filter(Boolean);
  const row = (name: Policy['harvest']) => {
    const [grain, food, pisae] = shown(cast[name]);
    const cells = [grain, food, order && LEDGER.pisaeOf(Number(pisae), order.units / LOAD)].filter(Boolean);
    return html(
      '<tr><th scope="row"><label>',
      `<input type="radio" name="harvest" value="${name}" data-change="harvest"${policy.harvest === name ? ' checked' : ''}>`,
      `${LEDGER[name]}</label></th>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`,
    );
  };
  return html(
    '<table class="harvest">',
    `<thead><tr><th scope="col"><h2>${LEDGER.harvest}</h2></th>${head.map((name) => `<th scope="col">${name}</th>`).join('')}</tr></thead>`,
    `<tbody>${row('help')}${row('work')}</tbody></table>`,
  );
}

onAction({
  harvest: (input) => {
    game.town.setPolicy({ harvest: (input as HTMLInputElement).value as Policy['harvest'] });
    commands.refresh();
  },
});

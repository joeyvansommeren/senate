// The water wheel: where it helps, and its panel. A wheel without a ditch gives nobody water, so both lead to the ditch.
import { BUILDINGS, SITE_TICKS } from '../data/buildings';
import { PUMP } from '../data/fields';
import { WAGE } from '../data/rules';
import { BUILDING_NAMES, WORKPLACE } from '../data/text';
import { WHEEL as words } from '../data/text/fieldWater';
import { today } from '../sim/calendar';
import { ditchOf } from '../sim/ditchCrops';
import { tilesIn, xyOf } from '../sim/ground';
import { buildWheel, proposeWheel, pumpSpots, type WheelPlan } from '../sim/pumpSpots';
import { trouble } from '../sim/staff';
import type { Bld } from '../sim/types';
import { middleOf } from '../view/camera';
import { cropRows } from './ditchPanel';
import { html } from './dom';
import { fireHtml } from './fire';
import { game } from './game';
import { svg } from './icons';
import { freeMiddle, freeRoom } from './look';
import { pauseButton, progress, stateLine } from './workplace';

const { size, jobs = 0 } = BUILDINGS.pump;
/** Its two people are paid only while it turns. */
const wages = jobs * WAGE * PUMP.months.length;
let known = { town: undefined as unknown, revision: -1, spots: [] as WheelPlan[] };
function spotsNow() {
  const { town } = game;
  if (known.town !== town || known.revision !== town.revision)
    known = { town, revision: town.revision, spots: pumpSpots(town) };
  return known.spots;
}
const tilesOfPlan = ({ x, y }: WheelPlan) => tilesIn(game.town, x, y, size);

/** The pointer so many tiles beside a white place still means that place. */
const PULLS = 2;
/** The wheel for this tile: the white place under the pointer or beside it, else a good place of his own. */
function wheelAt(tile: number): WheelPlan | undefined {
  const { town } = game;
  const [px, py] = xyOf(town, tile);
  const away = ({ x, y }: WheelPlan) =>
    Math.max(x - px, px - x - size + 1, y - py, py - y - size + 1, 0) +
    // Between two of them the nearer middle decides.
    Math.hypot(x + size / 2 - px - 0.5, y + size / 2 - py - 0.5) / 100;
  const [near] = [...spotsNow()].sort((a, b) => away(a) - away(b));
  if (near && away(near) < PULLS + 1) return near;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const own = proposeWheel(town, px - i, py - j);
      if (own) return own;
    }
  return undefined;
}
const shortOf = ({ coins }: WheelPlan) =>
  Math.max(0, Math.ceil(coins - (game.town.state.money - game.town.creditLimit)));

/** The wheel in the hand. Gives the words for the pointer. */
export function holdWheel(tile: number): { words: string; isBad: boolean } {
  const { town, view } = game;
  const { hints } = view;
  const spots = spotsNow();
  const plan = wheelAt(tile);
  hints.better = spots.filter((one) => one !== plan).flatMap(tilesOfPlan);
  if (!plan) {
    const [x, y] = xyOf(town, tile);
    hints.ghost = { kind: 'pump', x, y, bad: true };
    if (!town.listOf('farmhouses', ['farmhouse']).length) return { words: words.farm, isBad: true };
    return { words: spots.length ? words.begin : words.none, isBad: !spots.length };
  }
  const { x, y, street, coins } = plan;
  const short = shortOf(plan);
  hints.ghost = { kind: 'pump', x, y, bad: short > 0 };
  hints.streets = street.length ? street : undefined;
  if (short) return { words: words.short(short), isBad: true };
  const price = [words.coins(coins), street.length > 0 && words.withStreet(street.length)];
  return { words: `${price.filter(Boolean).join(' ')}. ${words.wages(wages)} ${words.lifts}`, isBad: false };
}
/** The click. The id of the wheel, or 0. */
export function placeWheel(tile: number): number {
  const plan = wheelAt(tile);
  return plan && !shortOf(plan) ? (buildWheel(game.town, plan)?.id ?? 0) : 0;
}
/** He takes the tool, and no white place is on the screen: the map goes to the nearest one, once. */
export function findBank() {
  const { town, view } = game;
  const spots = spotsNow();
  const { left, right, top, bottom } = freeRoom();
  const isSeen = spots.some((plan) =>
    tilesOfPlan(plan).every((tile) => {
      const [x, y] = middleOf(view, town, tile);
      const [a, b] = [view.world.x + x * view.world.scale.x, view.world.y + y * view.world.scale.y];
      return a > left && a < right && b > top && b < bottom;
    }),
  );
  if (spots.length && !isSeen) view.goTo(town, tilesOfPlan(spots[0])[0], freeMiddle());
}

export function pumpHtml(b: Bld): string {
  const { town } = game;
  const line = ditchOf(town, b);
  const isResting = !PUMP.months.includes(today(town).month);
  const isStopped = !!b.site || b.paused || !!trouble(town, b);
  return html(
    `<h1>${BUILDING_NAMES.pump}</h1>`,
    isStopped
      ? stateLine(b)
      : isResting
        ? `<p class="state">${svg('wait', 16)}${words.rests}</p>`
        : line && `<p class="state">${svg('check', 16)}${words.works}</p>`,
    b.site > 0 && progress(1 - b.site / SITE_TICKS[size]),
    fireHtml(b),
    line
      ? cropRows(line)
      : html(
          `<p>${words.noDitch}</p>`,
          `<button class="main" data-do="take" data-tool="ditch">${svg('ditch')}${words.dig}</button>`,
        ),
    !b.site &&
      !isResting &&
      `<dl><div><dt>${words.hands}</dt><dd>${WORKPLACE.handsNow(b.staffed ? jobs : 0, jobs)}</dd></div></dl>`,
    !b.site && pauseButton(b),
  );
}

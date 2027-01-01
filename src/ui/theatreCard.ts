// A theatre in the hand. White ground shows the slopes that carry its seats. Ticks mark homes that would come, and small
// pale dots the homes that hear the crowd on a show day: that is no harm, only good to know.
import { BUILDINGS } from '../data/buildings';
import { THEATRE_CARD as words } from '../data/text/theatre';
import { THEATRE } from '../data/theatre';
import { tilesIn } from '../sim/ground';
import { theatreBack } from '../sim/theatreLand';
import { buildTheatre, goodSlopes, proposeTheatre, type TheatrePlan, theatreNear } from '../sim/theatrePlan';
import { LEVEL, type Point, project } from '../view/camera';
import { $, html, paint } from './dom';
import { commands, game, hideCard } from './game';
import { svg } from './icons';
import { placeCard } from './mapCard';
import { riverNote } from './river';

let plan: TheatrePlan | undefined;
/** What the last answer was about. */
let asked = '';
export function dropTheatre() {
  if (plan) hideCard();
  plan = undefined;
  asked = '';
}

let slopes = { town: undefined as unknown, revision: -1, places: [] as { x: number; y: number }[] };
export function holdTheatre(tile: number) {
  const { town, view } = game;
  const { hints } = view;
  if (slopes.town !== town || slopes.revision !== town.revision)
    slopes = { town, revision: town.revision, places: goodSlopes(town) };
  const { x, y } = theatreNear(town, tile);
  // Where the building lies in the hand already, its own picture says enough.
  hints.better = slopes.places
    .filter((one) => Math.abs(one.x - x) >= THEATRE.side || Math.abs(one.y - y) >= THEATRE.side)
    .flatMap((one) => tilesIn(town, one.x, one.y, THEATRE.side));
  const now = [x, y, town.revision, Math.floor(town.state.money)].join();
  if (now !== asked) plan = proposeTheatre(town, x, y);
  asked = now;
  hints.ghost = { kind: 'theatre', x, y, bad: !plan || !!plan.problem || plan.short > 0 };
  if (!plan) return;
  hints.streets = plan.street.length ? plan.street : undefined;
  if (!plan.problem) {
    // A home that wishes and hears has the tick: the wish says more.
    const wishes = new Set(plan.wishes);
    hints.marks = plan.wishes;
    hints.hears = plan.hear.filter((id) => !wishes.has(id));
  }
  paintCard(plan);
}

function paintCard(p: TheatrePlan) {
  const box = $('crossing');
  box.hidden = false;
  box.classList.remove('pinned');
  box.setAttribute('aria-label', words.label);
  const { town } = game;
  const isSlope = (theatreBack(town.map, p.x, p.y) ?? 'arches') !== 'arches';
  const bad = p.problem || (p.short ? words.short(p.short) : '');
  paint(
    box,
    html(
      `<div class="price"><h2>${words.coins(p.coins)}</h2><span class="dim">${p.street.length ? words.withStreet(p.street.length) : words.first}</span></div>`,
      riverNote([{ kind: 'theatre', x: p.x, y: p.y }]),
      bad
        ? `<p class="warn">${bad}</p>`
        : html(
            `<p><b>${words.soon(p.months)}</b><br>${words.room(THEATRE.floors[1])} ${words.year(p.year.upTo)}</p>`,
            `<p>${isSlope ? p.saves : words.level}</p>`,
            p.wishes.length > 0 && `<p class="hears">${svg('check', 14)}${words.come(p.wishes.length)}</p>`,
            p.hear.length > 0 && `<p class="hears"><i></i>${words.hear(p.hear.length)}</p>`,
          ),
    ),
  );
}

/** The click. The id of the theatre if it stands there now, else 0. */
export function placeTheatre(): number {
  const b = plan && buildTheatre(game.town, plan);
  if (!b) return 0;
  dropTheatre();
  return b.id;
}
/** Coins come while the player looks. */
export function refreshTheatreCard() {
  const { town } = game;
  if (plan && !asked.endsWith([town.revision, Math.floor(town.state.money)].join())) commands.lookNow();
}

/** Pixels from the pointer to the side of the seats, with some space. */
const HALF = 190;
/** In each picture. */
export function placeTheatreCard() {
  if (!plan) return;
  const { town, view } = game;
  const { x, y } = plan;
  const { size } = BUILDINGS.theatre;
  const { world } = view;
  const up = town.map.height[y * town.map.size + x] * LEVEL;
  const points = [
    [0, 0],
    [size, 0],
    [0, size],
    [size, size],
    [size / 2, size / 2],
  ].map(([a, b]): Point => {
    const [px, py] = project(view, town, x + a, y + b, up);
    return [world.x + px * world.scale.x, world.y + py * world.scale.y];
  });
  placeCard(points, false, HALF * world.scale.x);
}

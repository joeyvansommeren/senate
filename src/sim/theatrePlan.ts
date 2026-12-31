// Before anybody pays for a theatre: the slopes that carry its seats, the street that it needs, and who comes or hears it.
import { STREET_COST } from '../data/rules';
import { THEATRE, theatreStages } from '../data/theatre';
import { type PlaceProblem, placeProblem, priceAt, whyNot, xyOf } from './ground';
import { theatreAt } from './theatre';
import { type Place, slopesOf, theatreBack } from './theatreLand';
import type { Town } from './town';
import type { Bld } from './types';

const { side } = THEATRE;
/** The council thought of a place already, and its button puts the tool in his hand there. */
function askedPlace(t: Town): Place | undefined {
  const ask = t.state.freePlay?.council?.asks.find(({ work }) => work === 'theatre');
  if (!ask) return;
  const [x, y] = xyOf(t, ask.place);
  return { x, y };
}
/** A street comes with the click, and what the chest lacks is said in coins. */
const isOpen = (problem?: PlaceProblem) => !problem || problem === 'street' || problem === 'money';

/** So many white places at once. */
const MOST = 5;
/** The slopes nearest to the homes, none of them over another one. That of the council comes first. */
export function goodSlopes(t: Town): Place[] {
  if (!t.rules.theatre) return [];
  const homes = t.listOf('plot', ['plot']).filter((home) => home.live);
  const [gx, gy] = xyOf(t, t.map.gate);
  const from = homes.length ? homes : [{ x: gx, y: gy }];
  const middle = (side - 1) / 2;
  const far = ({ x, y }: Place) =>
    Math.min(...from.map((one) => Math.hypot(one.x - x - middle, one.y - y - middle)));
  const best: Place[] = [];
  const ranked = slopesOf(t.map)
    .map((place) => ({ place, far: far(place) }))
    .sort((a, b) => a.far - b.far)
    .map(({ place }) => place);
  const asked = askedPlace(t);
  const isSlope = asked && slopesOf(t.map).some(({ x, y }) => x === asked.x && y === asked.y);
  for (const place of isSlope ? [asked, ...ranked] : ranked) {
    if (best.some(({ x, y }) => Math.abs(x - place.x) <= side && Math.abs(y - place.y) <= side)) continue;
    if (!isOpen(placeProblem(t, 'theatre', place.x, place.y))) continue;
    best.push(place);
    if (best.length === MOST) break;
  }
  return best;
}

/** Level ground costs more, so a slope may lie so many tiles further from the pointer. */
const SLOPE_WINS = 2.5;
/** So does the place of the council, but only if the pointer is over it. */
const ASKED_WINS = 3;
/** The place for a theatre under this tile: one that can stand there, and on a slope if one is near. */
export function theatreNear(t: Town, tile: number): Place {
  const [px, py] = xyOf(t, tile);
  const middle = Math.floor(side / 2);
  const places = Array.from({ length: side * side }, (_, i) => ({
    x: px - (i % side),
    y: py - Math.floor(i / side),
  }));
  const asked = askedPlace(t);
  const rank = ({ x, y }: Place) => {
    const isAsked = x === asked?.x && y === asked.y;
    const isSlope = (theatreBack(t.map, x, y) ?? 'arches') !== 'arches';
    const far = Math.hypot(x + middle - px, y + middle - py);
    return (
      (isOpen(placeProblem(t, 'theatre', x, y)) ? 0 : 1000) +
      (isSlope ? 0 : SLOPE_WINS) -
      (isAsked ? ASKED_WINS : 0) +
      far
    );
  };
  return places.map((place) => ({ place, rank: rank(place) })).sort((a, b) => a.rank - b.rank)[0].place;
}

export interface TheatrePlan extends Place {
  /** Tiles of new street from the gate. */
  street: number[];
  /** The first stage with that street. */
  coins: number;
  months: number;
  /** One sentence, empty on level ground. */
  saves: string;
  /** What the shows of a year cost at the most, before he chooses anything. */
  year: { days: number; upTo: number };
  /** Homes that would like to come, and homes that hear the crowd. */
  wishes: number[];
  hear: number[];
  problem: string;
  short: number;
}
export function proposeTheatre(t: Town, x: number, y: number): TheatrePlan | undefined {
  const at = theatreAt(t, x, y);
  if (!at) return;
  const { problem, street } = at;
  const [first] = theatreStages(at.back ?? 'arches');
  const coins = priceAt(t, 'theatre', x, y) + (street?.length ?? 0) * STREET_COST;
  return {
    x,
    y,
    street: street ?? [],
    coins,
    months: first.months,
    saves: at.saves,
    year: at.year,
    wishes: at.wishes,
    hear: at.hear,
    problem: isOpen(problem) && street ? '' : whyNot(t, 'theatre', x, y),
    short: Math.max(0, Math.ceil(coins - (t.state.money - t.creditLimit))),
  };
}
/** The street and the ground are one step for Undo. */
export function buildTheatre(t: Town, plan: TheatrePlan): Bld | null {
  if (plan.problem || plan.short) return null;
  t.beginStroke();
  const isPaved = !plan.street.length || t.pave(plan.street);
  const b = isPaved ? t.place('theatre', plan.x, plan.y) : null;
  t.endStroke();
  if (!b && isPaved && plan.street.length) t.undo();
  return b;
}

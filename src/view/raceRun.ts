// How a race goes, as numbers only: where each team is at a moment, which way it looks, and how many laps are over. It follows from the
// day, the winner of the rules and the words of the sign writer, so the same race looks the same again. Places are tiles from the middle
// of the circus, as in the table of the artist.
import { COLOURS, RACES, type Tale } from '../data/circus';

/** What the table of the circus says about its track. */
export interface Track {
  /** The middle of the wall. */
  middle: [x: number, y: number];
  /** The two ends of the wall. */
  wall: [near: number, far: number];
  /** The ends of the straights: there they turn. */
  turns: [near: number, far: number];
  /** How far from the wall each lane is. */
  lanes: number[];
  /** Behind the gates, one for each team. With eight of them each colour has two. */
  start: [x: number, y: number][];
}
export const LAPS = 7;
/** Parts of the day: they come out, they race, and the winner goes round once more. */
const RACE_TICKS = RACES.lasts - RACES.honour;
/** The race is thought out at so many moments. Between them each team goes on evenly. */
const MOMENTS = 240;
export interface Racer {
  x: number;
  y: number;
  /** Which way it drives, as an angle on the map of the circus. */
  dx: number;
  dy: number;
  alpha: number;
  /** Laps behind it, with parts. */
  laps: number;
}
interface Plan {
  /** For each moment and each team: laps, and tiles from the wall. */
  laps: number[][];
  lane: number[][];
}
const smooth = (n: number) => {
  const p = Math.min(1, Math.max(0, n));
  return p * p * (3 - 2 * p);
};
/** Laps before or behind the usual pace at this part of the race, 0 to 1. */
function leadOf(tale: Tale, place: number, seed: number, p: number): number {
  // At the end they come in one after the other: the winner first.
  const end = -place * 0.11;
  const wave =
    0.115 * Math.sin((p * 2.6 + place * 0.29 + seed * 0.13) * 2 * Math.PI) +
    0.045 * Math.sin((p * 5.3 + place * 0.61 + seed * 0.37) * 2 * Math.PI);
  let own = wave;
  // "comeback": last until the sixth dolphin. "outside": two are in front until the last lap, and he goes past them.
  if (place === 0 && tale === 'comeback') own = -0.26 + 0.25 * wave;
  if (place === 0 && tale === 'outside') own = -0.13 + 0.4 * wave;
  if (place === 0 && tale === 'leads') own = 0.08 + 0.6 * wave;
  if (place > 0 && tale === 'outside' && place < 3) own = 0.05 + 0.5 * wave;
  const turnsAt = tale === 'comeback' ? 0.86 : 0.88;
  return own * (1 - smooth((p - turnsAt) / (1 - turnsAt))) + end * smooth((p - turnsAt) / (1 - turnsAt));
}
const plans = new Map<string, Plan>();
/** The whole race, once. "order" are the numbers of the teams as they come in. */
function planOf(order: number[], tale: Tale, seed: number, track: Track): Plan {
  const { lanes } = track;
  const close = CLOSE * (SMALL_LAP / lapOf(track));
  const key = [order, tale, seed].join();
  const known = plans.get(key);
  if (known) return known;
  const laps: number[][] = [];
  const lane: number[][] = [];
  for (let m = 0; m <= MOMENTS; m++) {
    const p = m / MOMENTS;
    // They come from a stand, and nobody goes back.
    const base = (LAPS * (p < 0.04 ? (p * p) / 0.08 : p - 0.02)) / 0.98;
    const now: number[] = [];
    for (const [place, team] of order.entries()) {
      // The second four come out behind the first four, and go after them.
      const late = team < lanes.length ? 0 : BEHIND * (1 - smooth(p / 0.5));
      // With eight of them the field is long on the way.
      const spread =
        order.length > lanes.length ? (order.length / 2 - place) * SPREAD * Math.sin(p * Math.PI) : 0;
      const lead = (leadOf(tale, place, seed, p) - late + spread) * smooth(p / 0.12);
      now[team] = Math.max(m ? laps[m - 1][team] : 0, base + lead);
    }
    laps.push(now);
    // Who is in front has the short way beside the wall. Who is close behind him goes one lane further out.
    const row = [...now.keys()].sort((a, b) => now[b] - now[a]);
    const own: number[] = [];
    for (const [i, team] of row.entries()) {
      const taken = row
        .slice(0, i)
        .filter((other) => now[other] - now[team] < close)
        .map((other) => own[other]);
      own[team] = CHOICE.find((n) => !taken.includes(n)) ?? lanes.length - 1;
    }
    lane.push(own.map((n) => lanes[n]));
  }
  // Nobody jumps to another lane: it takes him a while, and he begins a little earlier.
  const soft = lane.map((_, m) =>
    order.map((_, team) => {
      let [sum, count] = [0, 0];
      for (let k = -SOFT; k <= SOFT; k++) {
        const some = lane[Math.min(MOMENTS, Math.max(0, m + k))];
        sum += some[team];
        count++;
      }
      return sum / count;
    }),
  );
  const plan = { laps, lane: soft };
  plans.clear();
  plans.set(key, plan);
  return plan;
}
/** Laps between two teams that need a lane each, and moments of a change of lanes. */
const CLOSE = 0.085;
const SOFT = 3;
/** Four horses are as wide as two lanes. So the second one leaves a lane free, and only a third one drives between them. */
const CHOICE = [0, 2, 3, 1];

/** Laps by which the second team of each colour begins behind the first. */
const BEHIND = 0.1;
/** And by which each of eight teams stays behind the next one in the middle of the race. */
const SPREAD = 0.035;

/** A lap is measured along this lane. So who changes his lane stays beside the others. */
const USUAL = 1.2;
const lapOf = ({ turns: [near, far] }: Pick<Track, 'turns'>) => 2 * (far - near + Math.PI * USUAL);
/** The tiles of a lap in the small circus: there the distances between two teams were chosen. */
const SMALL_LAP = lapOf({ turns: [-3.4, 2.9] });
/** The point of this lane after a part of a lap, from the first straight on. They drive round to the left, as in Rome. */
function onLane({ middle: [cx], turns: [near, far] }: Track, lane: number, lap: number) {
  const straight = far - near;
  const arc = Math.PI * USUAL;
  let left = (lap - Math.floor(lap)) * 2 * (straight + arc);
  if (left < straight) return { x: cx - lane, y: far - left, dx: 0, dy: -1 };
  left -= straight;
  if (left < arc) {
    const [sin, cos] = [Math.sin(left / USUAL), Math.cos(left / USUAL)];
    return { x: cx - lane * cos, y: near - lane * sin, dx: sin, dy: -cos };
  }
  left -= arc;
  if (left < straight) return { x: cx + lane, y: near + left, dx: 0, dy: 1 };
  const [sin, cos] = [Math.sin((left - straight) / USUAL), Math.cos((left - straight) / USUAL)];
  return { x: cx + lane * cos, y: far + lane * sin, dx: -sin, dy: cos };
}

/** From his own gate he comes to his lane before the wall begins. Who starts on the left takes the outer lane, so nobody crosses. */
const OUT = 0.05;
/** After so much of a lap everybody drives where he likes. */
const FREE = 0.3;
function placeOf(track: Track, team: number, chosen: number, laps: number) {
  const { lanes, start, wall } = track;
  const first = lanes[lanes.length - 1 - (team % lanes.length)];
  const lane = first + (chosen - first) * smooth((laps - OUT) / (FREE - OUT));
  if (laps >= OUT) return onLane(track, lane, laps);
  const goal = onLane(track, first, OUT);
  const [x, y] = start[team];
  const at = (part: number) => {
    const down = y + (goal.y - y) * part;
    return { x: x + (goal.x - x) * smooth((y - down) / (y - wall[1] - 0.05)), y: down };
  };
  const [now, then] = [at(laps / OUT), at(laps / OUT + 0.05)];
  return { ...now, dx: then.x - now.x, dy: then.y - now.y };
}

/** The order in which they come in. Behind the winner it follows from the day. */
export function orderOf(won: number, seed: number, teams: number = COLOURS.length): number[] {
  const others = Array.from({ length: teams }, (_, i) => i).filter((i) => i !== won);
  const first = seed % others.length;
  return [won, ...others.slice(first), ...others.slice(0, first)];
}
export interface Race {
  racers: Racer[];
  /** Laps that the first of them has behind him: so many dolphins are down. */
  over: number;
  /** The doors of the gates are open. */
  isOpen: boolean;
}
/** The race so many ticks after its beginning. */
export function raceAt(track: Track, colour: number, tale: Tale, seed: number, ticks: number): Race {
  const teams = track.start.length;
  // One of the two teams of this colour.
  const won = colour + (teams > COLOURS.length && seed % 2 ? COLOURS.length : 0);
  const order = orderOf(won, seed, teams);
  const plan = planOf(order, tale, seed, track);
  const at = Math.min(1, Math.max(0, ticks / RACE_TICKS)) * MOMENTS;
  const m = Math.min(MOMENTS - 1, Math.floor(at));
  const between = (rows: number[][], team: number) =>
    rows[m][team] + (rows[m + 1][team] - rows[m][team]) * (at - m);
  const after = Math.max(0, ticks - RACE_TICKS) / RACES.honour;
  const racers = order.map((_, team): Racer => {
    let laps = between(plan.laps, team);
    const lane = between(plan.lane, team);
    // They run out. The winner goes round once more, slowly, and the others leave the track to him.
    const isFirst = team === won;
    if (after > 0)
      laps += isFirst ? 1.15 * (1 - (1 - after) ** 1.6) : 0.4 * (1 - (1 - Math.min(1, after * 2)) ** 2);
    const alpha = isFirst ? 1 - smooth((after - 0.9) / 0.1) : 1 - smooth((after - 0.35) / 0.15);
    return { ...placeOf(track, team, lane, laps), alpha, laps };
  });
  return {
    racers,
    over: Math.min(LAPS, Math.floor(Math.max(...racers.map(({ laps }) => laps)) + 1e-6)),
    isOpen: ticks > 0,
  };
}
/** Which of the eight ways this is: 0 is straight to the front of the drawing, and each step an eighth to the right hand of who looks
 * at it. */
export const eighthOf = (dx: number, dy: number) =>
  ((Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) % 8) + 8) % 8;

/** They run on foot: a round takes so many milliseconds. For a while each is a little faster, and then a little slower. */
const ROUND = 9000;
const WHILE = 5200;
const FASTER = 0.04;
/** Rounds that this runner has behind him. His pace is that of the clock with its change added up, so he never jumps, also in a town whose
 * clock has gone for many years. */
export const roundsOf = (clock: number, runner: number) =>
  clock / ROUND - FASTER * (WHILE / ROUND) * Math.cos(clock / WHILE + runner * 1.9);

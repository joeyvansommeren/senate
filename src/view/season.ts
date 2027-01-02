// The colours of the year. They change slowly, never at once.
import { FLOWER_MONTHS, GROUND_COLOURS, MONTH_TINTS, type SeasonRamp } from '../data/look';
import { today } from '../sim/calendar';
import type { Town } from '../sim/town';

const part = (colour: number, shift: number) => (colour >> shift) & 255;
const SHIFTS = [16, 8, 0];

/** Between two colours. "share" 0 gives the first one. */
const between = (a: number, b: number, share: number) =>
  SHIFTS.reduce(
    (sum, shift) => sum | (Math.round(part(a, shift) + (part(b, shift) - part(a, shift)) * share) << shift),
    0,
  );

/** The place in the year, from 0 (1 January) to 12. */
export function placeInYear(t: Town) {
  const { month, part: passed } = today(t);
  return month - 1 + passed;
}

export function seasonTint(t: Town) {
  // The table holds the middle of each month.
  const place = placeInYear(t) - 0.5 + 12;
  return between(MONTH_TINTS[Math.floor(place) % 12], MONTH_TINTS[(Math.floor(place) + 1) % 12], place % 1);
}

// ---------- the ground ----------
/** The day on which each season is most itself: middle of January, end of April, end of July, end of October. */
const PEAKS = [0.5, 3.9, 6.7, 9.8];
/** Between the peaks a season stays for a while and then goes over into the next one. */
function seasonsAt(place: number): [from: number, to: number, share: number] {
  for (let i = 0; i < 4; i++) {
    const start = PEAKS[i];
    const end = PEAKS[(i + 1) % 4] + (i === 3 ? 12 : 0);
    const at = place < PEAKS[0] ? place + 12 : place;
    if (at < start || at > end) continue;
    const share = (at - start) / (end - start);
    return [i, (i + 1) % 4, share * share * (3 - 2 * share)];
  }
  return [0, 0, 0];
}
const rampAt = (ramp: SeasonRamp, place: number) => {
  if (ramp.length === 1) return ramp[0];
  const [from, to, share] = seasonsAt(place);
  return ramp[from].map((colour, i) => between(colour, ramp[to][i], share));
};
/** A colour of a ramp of three: 0 = dark, 1 = light. */
const onRamp = ([dark, middle, light]: number[], at: number) =>
  at < 0.5 ? between(dark, middle, at * 2) : between(middle, light, at * 2 - 1);

/** How far a flower is open. It comes and goes in half a month. */
function openness(from: number, to: number, place: number) {
  return Math.min(1, Math.max(0, Math.min(place - from, to - place) * 2));
}

/** The places of plain and of dry grass in GROUND_COLOURS. */
const [PLAIN, DRY] = [0, 3];
/** The grey of a layer of grass in art/stone.py: the game makes it as light as the land with it. */
const SOD_LIGHT = 0.86;
/** The colour for grass that is a picture and lies on a rock: between plain and dry, as the land beside it. */
export function grassTint(place: number, dryness: number, of = GROUND_COLOURS) {
  const middle = (row: number) => onRamp(rampAt(of[row].ramp!, place), 0.55);
  const colour = between(middle(PLAIN), middle(DRY), dryness);
  return SHIFTS.reduce(
    (sum, shift) => sum | (Math.min(255, Math.round(part(colour, shift) / SOD_LIGHT)) << shift),
    0,
  );
}

/** The numbers 0 to 7 of a patch of grass are its ramp. */
const RAMP_STEPS = 8;
/** The colour of each number of each patch, as the picture card wants it. */
export function groundColours(place: number, of = GROUND_COLOURS) {
  const rows = GROUND_COLOURS.length;
  const colours = new Uint8Array(rows * 16 * 4);
  of.forEach(({ ramp, rest, flowers }, row) => {
    const now = ramp ? rampAt(ramp, place) : [];
    const list = ramp ? Array.from({ length: RAMP_STEPS }, (_, i) => onRamp(now, i / (RAMP_STEPS - 1))) : [];
    for (const colour of rampAt(rest, place)) list.push(colour);
    // Out of season a flower is only a light blade of grass.
    if (flowers) {
      flowers.forEach((colour, i) => {
        const [from, to] = FLOWER_MONTHS[i];
        list.push(between(list[5], colour, openness(from, to, place)));
      });
    }
    list.forEach((colour, i) => {
      colours.set([...SHIFTS.map((shift) => part(colour, shift)), 255], (row * 16 + i) * 4);
    });
  });
  return { colours, rows };
}

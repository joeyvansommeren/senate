// What a town knows about raids, and the small questions that the other rules ask. A town without the book gets nothing from any of them,
// and is byte for byte the town that it always was.
import { WORKERS_PER_FLOOR } from '../../data/homes';
import { isWarKind, PIECES_OF_ARMS, type Piece } from '../../data/war/pieces';
import { BANDS, MOURNING } from '../../data/war/rules';
import { OUR_UNITS, type OurUnit, sizeOf, UNITS } from '../../data/war/units';
import { SHUT } from '../../data/war/walls';
import { today } from '../calendar';
import type { Town } from '../town';
import type { Band, Bld, WarBook, WarSetting } from '../types';
import { type Sailing, spearsOut } from './fleet';
import { crewed } from './wallLine';

export const warOf = (t: Town): WarBook | undefined => (t.rules.war ? t.state.freePlay?.war : undefined);
export const settingOf = (t: Town): WarSetting => warOf(t)?.setting ?? 'peace';
/** Raids may come here. The tools, the page and the talk ask this. */
export const isArmed = (t: Town) => settingOf(t) !== 'peace';
/** The player may choose: an open town, and no scenario. A saga lives in peace until an episode can say something else. */
export const mayChooseWar = (t: Town) =>
  t.rules.war && !!t.state.freePlay && !t.state.freePlay.scenario && !t.state.freePlay.saga;

/** "isSea": the map has water for ships of war. */
export const newWarBook = (setting: WarSetting, since = 0, isSea = true): WarBook => ({
  setting,
  since,
  bands: [],
  pieces: Object.fromEntries(PIECES_OF_ARMS.map((piece) => [piece, 0])) as WarBook['pieces'],
  hurt: [],
  stone: [],
  past: [],
  paid: 0,
  steps: 0,
  ...(isSea && { sea: true as const }),
});
// ---------- bands ----------
export const piecesOf = (unit: OurUnit): readonly Piece[] => UNITS[unit].pieces;
/** A crew has one engine. Of everything else each man has his own. */
export const wantsOf = (unit: OurUnit, piece: Piece, men: number) =>
  piece === 'ballistas' && UNITS[unit].engine ? Math.min(1, men) : men;
export const lacksOf = ({ unit, arms, men }: Band): { piece: Piece; men: number }[] =>
  piecesOf(unit)
    .map((piece) => ({ piece, men: wantsOf(unit, piece, men.length) - (arms[piece] ?? 0) }))
    .filter((one) => one.men > 0);
/** Half months that are left on the drill field. */
export const drillLeft = ({ unit, drill }: Band) => Math.max(0, 2 * UNITS[unit].drill - drill);
/** Enough men with everything in their hands. */
export const isReady = (b: Band) => b.men.length >= sizeOf(b.unit) / 2 && !lacksOf(b).length && !drillLeft(b);
export const isUnit = (unit: unknown): unit is OurUnit => (OUR_UNITS as readonly unknown[]).includes(unit);

const fields = (t: Town) => t.listOf('drill fields', ['drillfield']).filter((b) => !b.site && !b.paused);
/** The bands that have a place on a drill field in this month, the oldest first. */
export function drilling(t: Town): Band[] {
  const book = warOf(t);
  if (!book || book.setting === 'peace') return [];
  const room = fields(t).length * BANDS.onField;
  return room ? book.bands.filter((b) => drillLeft(b) && !b.called).slice(0, room) : [];
}
/** Those of them whose field has its man today. Only they learn something. */
export function training(t: Town): Band[] {
  const here = fields(t);
  return drilling(t).filter((_, i) => here[Math.floor(i / BANDS.onField)]?.staffed);
}
/** Who would drill on each field that is open, with the hands that this takes from their work: half of them outside of winter. */
export const drillPlaces = (t: Town): { field: Bld; hands: number }[] => {
  const all = drilling(t);
  return fields(t).map((field, i) => ({
    field,
    hands: halfOf(t, all.slice(i * BANDS.onField, (i + 1) * BANDS.onField)),
  }));
};
const halfOf = (t: Town, bands: Band[]) =>
  isDrillWinter(t) ? 0 : bands.reduce((sum, b) => sum + Math.floor(b.men.length / 2), 0);
export const isDrillWinter = (t: Town) => BANDS.drillsIn.includes(today(t).month);
/** This field has somebody to look after. */
export const wantsDrillMaster = (t: Town, b: Bld) =>
  b.kind === 'drillfield' && drilling(t).length > fields(t).indexOf(b) * BANDS.onField;

/** The surgeon has somebody to look after: men lie at home, or a day comes on which some may. */
export function wantsSurgeon(t: Town): boolean {
  const book = warOf(t);
  if (!book || !isArmed(t)) return false;
  const { coming, fight, hurt } = book;
  return !!fight || hurt.length > 0 || (!!coming && coming.due - t.month() <= BANDS.called);
}
/** Two people look over the land from a signal tower. */
export const seesFar = (t: Town) =>
  t.listOf('signal towers', ['signaltower']).some((b) => b.staffed && !b.site);
export const hasCare = (t: Town) => t.listOf('surgeons', ['surgeon']).some((b) => b.staffed && !b.site);

/** A building of war in a town at peace: it stands, and nothing is made, fetched, paid or mended for it. */
export const isResting = (t: Town, { kind }: Pick<Bld, 'kind'>) => isWarKind(kind) && !isArmed(t);

// ---------- hands ----------
/** Hands at the gates and on the towers: in the month before they are shut, and until they open. */
export function crewHands(t: Town): number {
  const raid = warOf(t)?.coming;
  return raid?.answer === 'shut' && raid.due - t.month() <= BANDS.called ? SHUT.crew * crewed(t) : 0;
}
/** Hands that are paid but stand in a band now: called men, and half of those who drill outside of winter. "drills": who does, if the
 * people are still shared. */
/** "when": in a plan, and for the ships of that time. The plan itself gives the ships their spears. */
export function bandHands(t: Town, drills = training(t), when?: Sailing): number {
  const book = warOf(t);
  if (!book) return 0;
  // If all go out on the ships, nobody stands at the gates or on the beach.
  const crew = when === 'called' ? 0 : crewHands(t);
  if (!book.bands.length) return crew;
  const ashore =
    when === 'called'
      ? 0
      : book.bands.reduce((sum, b) => sum + (b.called && !b.aboard ? b.men.length : 0), 0);
  // Of a band that serves on the ships only those leave their work who stand on a deck.
  const called = ashore + (when === undefined ? spearsOut(t) : 0);
  return crew + called + halfOf(t, drills);
}
/** Hands that a town has less: its bands, who lies at home, and one in each house that mourns. */
export function handsAway(t: Town, drills = training(t), when?: Sailing): number {
  const book = warOf(t);
  if (!book) return 0;
  const away = bandHands(t, drills, when) + restingHands(t);
  if (!away) return 0;
  const all = t.state.blds.reduce((sum, b) => sum + (b.kind === 'plot' && b.live ? b.floors : 0), 0);
  return Math.min(away, all * WORKERS_PER_FLOOR);
}
/** Who lies at home now, and the empty places of those who died. Only as long as somebody lives there. */
export function restingHands(t: Town) {
  const book = warOf(t);
  if (!book || !isArmed(t)) return 0;
  const isHome = (id: number) => !!t.bld(id)?.live;
  const now = t.month();
  return (
    book.hurt.filter(({ home, until }) => until > now && isHome(home)).length +
    book.stone.filter(({ home, month, moved }) => now - month < MOURNING && !moved && isHome(home)).length
  );
}
/** Does this home mourn? Its people speak of him, and a dark cloth hangs at the door. The last one who died. */
export function mournedAt(t: Town, home: number) {
  const book = warOf(t);
  if (!book?.stone.length || !isArmed(t)) return undefined;
  const now = t.month();
  return book.stone.filter((one) => one.home === home && !one.moved && now - one.month < MOURNING).at(-1);
}

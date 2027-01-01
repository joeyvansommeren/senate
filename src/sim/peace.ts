// The altar of peace. Carts go past it in the evening and not by day, so the streets round it are quiet for the nearest homes. On 30
// January the town comes and stands there for a while.
import { BUILDINGS } from '../data/buildings';
import { type Size, sidesOf, spanOf } from '../data/footprint';
import { PEACE } from '../data/greatWorks';
import { PEACE_NEWS } from '../data/text/greatWorks';
import { DAY } from '../data/theatre';
import { MONTH } from '../data/year';
import { today } from './calendar';
import { homesWithin } from './errands';
import { doorsOf, tileAt } from './ground';
import { sendGuests } from './people';
import { addNotice } from './story/wall';
import type { Town } from './town';
import type { Bld, Kind } from './types';

const altarOf = (t: Town): Bld | undefined => t.listOf('peaceAltar', ['peaceAltar'])[0];
type Spot = { x: number; y: number };
/** Tiles between two pieces of ground, on the longest side. 0: they touch. */
export function between(a: Spot, sizeA: Size, b: Spot, sizeB: Size) {
  const [[w, h], [i, j]] = [spanOf(sizeA), spanOf(sizeB)];
  return Math.max(b.x - a.x - w, a.x - b.x - i, b.y - a.y - h, a.y - b.y - j, 0);
}
const SMOKY = (Object.keys(BUILDINGS) as Kind[]).filter((kind) => BUILDINGS[kind].smoke !== undefined);
/** Nobody carves a white wall in the smoke of a kiln. */
export const isInSmoke = (t: Town, x: number, y: number, size: Size) =>
  t.listOf('smoke', SMOKY).some((b) => between({ x, y }, size, b, sidesOf(b)) < BUILDINGS[b.kind].smoke!);

/** The plots beside a street with carts for which it is quiet all the same: the nearest ones, and never many. Nobody asks whether
 * somebody lives there now, so an opened town has the same ones. */
export function quietPlots(t: Town, altar: Pick<Bld, 'kind' | 'x' | 'y'>): Bld[] {
  const far = (b: Bld) => between(altar, sidesOf(altar), b, sidesOf(b));
  return t
    .listOf('homes of all', ['plot', 'elite'])
    .filter((b) => far(b) < PEACE.reach && doorsOf(t, b).some((door) => t.busy[door]))
    .sort((a, b) => far(a) - far(b) || a.id - b.id)
    .slice(0, PEACE.homes);
}
/** After the ways of the carts are known. */
export function markPeace(t: Town) {
  const altar = altarOf(t);
  t.peace.clear();
  if (altar && altar.work!.done >= PEACE.from) for (const { id } of quietPlots(t, altar)) t.peace.add(id);
}

/** Once a year, from the day on which there is a table. */
export function stepPeace(t: Town, tickOfMonth: number) {
  if (tickOfMonth !== PEACE.start) return;
  const altar = altarOf(t);
  const { month, year } = today(t);
  if (!altar || month !== PEACE.month || altar.work!.done < PEACE.table || !doorsOf(t, altar).length) return;
  const homes = [...homesWithin(t, altar, PEACE.walk).keys()].filter(({ live }) => live);
  if (!homes.length) return;
  sendGuests(t, altar, homes);
  const lines = PEACE_NEWS;
  const line = lines[(((t.month() / 12) | 0) + altar.id) % lines.length];
  addNotice(t, t.state.freePlay!, 'news', `peace-${year}`, line, tileAt(t, altar.x + 1, altar.y + 1));
}
/** The fire on its table burns in these days only. */
export const burnsForPeace = (t: Town) =>
  today(t).month === PEACE.month && t.state.tick % MONTH >= PEACE.start - DAY;

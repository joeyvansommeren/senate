import { SITE_TICKS } from '../data/buildings';
import { isDistrictName } from '../data/districts';
import { MOST_FAMILIES } from '../data/families';
import { sidesOf } from '../data/footprint';
import { MAX_FLOORS } from '../data/homes';
import { FREE_PLAY_START, MODES } from '../data/modes';
import { scenarioHas } from '../data/scenarios';
import { SHOW_MONTHS, SHOWS, THEATRE, theatreStages } from '../data/theatre';
import { MONTH } from '../data/year';
import { theatreBack } from './theatreLand';
import type { Bld, Good, MapDef, Performance, State, Theatre } from './types';

const whole = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max;
const family = (n: unknown) => typeof n === 'number' && whole(n, 0, MOST_FAMILIES - 1);
const slotOf = (tick: number) =>
  SHOW_MONTHS.indexOf(((FREE_PLAY_START.month - 1 + Math.floor(tick / MONTH)) % 12) + 1);
const timeOfShow = (tick: number) => tick % MONTH === THEATRE.afternoon && slotOf(tick) >= 0;

function wholeResult(last: Performance, tick: number, capacity: number) {
  if (
    !last ||
    typeof last.show !== 'string' ||
    !Object.hasOwn(SHOWS, last.show) ||
    !whole(last.tick, 0, tick) ||
    !timeOfShow(last.tick)
  )
    return false;
  const { districts, locals, strangers, sales, run, feeling } = last;
  return (
    whole(run, 1, THEATRE.turnout.length) &&
    ['glad', 'hungry', 'unpaid'].includes(feeling) &&
    whole(locals, 0, capacity) &&
    (last.hoped === undefined || last.hoped === true) &&
    whole(
      strangers,
      0,
      Math.floor(SHOWS[last.show].guests * Math.max(...THEATRE.guests) * THEATRE.hopedFor),
    ) &&
    sales % 2 === 0 &&
    whole(sales, 0, strangers * Math.max(...Object.values(THEATRE.stall))) &&
    Array.isArray(districts) &&
    districts.every((d) => d && (d.name === '' || isDistrictName(d.name)) && whole(d.people, 1, locals)) &&
    new Set(districts.map((d) => d.name)).size === districts.length &&
    districts.reduce((n, d) => n + d.people, 0) === locals
  );
}

const isShow = (show: unknown) => typeof show === 'string' && Object.hasOwn(SHOWS, show);
/** At most one show for each date of a year, the last one among them. */
function wholePast({ past, last, shown, called }: Theatre, tick: number) {
  if (
    called !== undefined &&
    (!called ||
      !isShow(called.show) ||
      (called.hoped !== undefined && called.hoped !== true) ||
      !whole(called.tick, 0, tick + THEATRE.booking) ||
      !timeOfShow(called.tick))
  )
    return false;
  if ((past === undefined) !== (last === undefined) || (shown === undefined) !== (last === undefined))
    return false;
  if (!past || !last) return true;
  return (
    whole(shown!, 1, Number.MAX_SAFE_INTEGER) &&
    Array.isArray(past) &&
    past.length <= SHOW_MONTHS.length + Object.keys(SHOWS).length &&
    past.length <= shown! &&
    past.every(
      (one, i) =>
        one &&
        isShow(one.show) &&
        whole(one.tick, i ? past[i - 1].tick + 1 : 0, tick) &&
        timeOfShow(one.tick),
    ) &&
    past.at(-1)!.tick === last.tick &&
    past.at(-1)!.show === last.show
  );
}

/** All stages share one clock. Only the current delivery is on site.
 * The last stage may leave its completed bill, or none after undo. */
export function wholeStage(b: Bld, map: MapDef, tick: number) {
  const { theatre: house, work, site } = b;
  if (!house || !work || house.back !== theatreBack(map, b.x, b.y) || !house.back) return false;
  const { done, running, got, ticksLeft } = work;
  const begun = done + Number(running);
  if (
    !whole(site, 0, SITE_TICKS[THEATRE.side]) ||
    // The first stage waits for the ground.
    (site && (done || (running && ticksLeft !== theatreStages(house.back)[0].months * MONTH))) ||
    !whole(done, 0, 4) ||
    begun > 4 ||
    work.crew !== undefined ||
    work.answer !== undefined ||
    work.name !== undefined ||
    Object.keys(b.stock).length
  )
    return false;
  const { seats, statue, front, programme } = house;
  if (begun < 2 ? seats !== undefined : seats !== 'wood' && seats !== 'stone') return false;
  if (begun < 3 ? statue !== undefined : statue !== 'actor' && !family(statue)) return false;
  if (begun < 4 ? front !== undefined : front !== 'street' && !family(front)) return false;
  if (
    !Array.isArray(programme) ||
    programme.length !== SHOW_MONTHS.length ||
    !programme.every(
      (p) => p === 'nothing' || p === 'street' || (typeof p === 'string' && Object.hasOwn(SHOWS, p)),
    )
  )
    return false;
  if (
    (house.last !== undefined ||
      house.past !== undefined ||
      house.shown !== undefined ||
      house.called !== undefined) &&
    !done
  )
    return false;
  if (!wholePast(house, tick)) return false;
  const stage = theatreStages(house.back, seats)[begun - 1];
  if (running ? !whole(ticksLeft, 1, stage.months * MONTH) : ticksLeft !== 0) return false;
  if (
    begun &&
    !MODES.freePlay.stone &&
    ((house.back === 'arches' && begun >= 2) || seats === 'stone' || begun >= 3)
  )
    return false;
  if (!running && !Object.keys(got).length) return true;
  return (
    !!stage &&
    Object.entries(got).every(([key, n]) => {
      const need = stage.goods[key as Good];
      return !!need && whole(n, 0, need) && (running || n === need);
    }) &&
    (running || Object.keys(got).length === Object.keys(stage.goods).length)
  );
}

export function wholeTheatre({ blds, freePlay, mode, roads, tick, walkers }: State, map: MapDef) {
  const on =
    mode === 'freePlay' &&
    MODES.freePlay.theatre &&
    (!freePlay?.scenario || scenarioHas(freePlay.scenario.id, 'theatre'));
  const houses = blds.filter((b) => b.kind === 'theatre');
  const [b] = houses;
  if (houses.length > 1 || (b && !on)) return false;
  if (b) {
    const { last } = b.theatre!;
    if (last !== undefined && !wholeResult(last, tick, THEATRE.floors[b.work!.done])) return false;
    const { side } = THEATRE;
    for (let y = b.y; y < b.y + side; y++)
      for (let x = b.x; x < b.x + side; x++) if (roads[y * map.size + x]) return false;
    if (
      blds.some(
        (o) =>
          o !== b &&
          o.x < b.x + side &&
          o.y < b.y + side &&
          o.x + sidesOf(o)[0] > b.x &&
          o.y + sidesOf(o)[1] > b.y,
      )
    )
      return false;
  }
  for (const home of blds) {
    if (home.theatre !== undefined && home !== b) return false;
    if (
      home.joyUntil !== undefined &&
      (!on ||
        (home.kind !== 'plot' && home.kind !== 'elite') ||
        !home.live ||
        !whole(home.joyUntil, 0, tick + SHOWS.play.joy * THEATRE.hopedFor * MONTH))
    )
      return false;
  }
  const parties = new Set<string>();
  for (const w of walkers) {
    if (w.show === undefined) {
      if (w.party !== undefined) return false;
      continue;
    }
    const key = `${w.show}/${w.bld}`;
    if (
      !on ||
      !b?.work?.done ||
      !whole(w.show, 0, tick + THEATRE.booking) ||
      !timeOfShow(w.show) ||
      parties.has(key) ||
      w.carry !== undefined ||
      w.units !== undefined ||
      w.wanted !== undefined ||
      !whole(w.wait, 0, THEATRE.booking) ||
      (w.show > tick && b.theatre!.programme[slotOf(w.show)] === 'nothing') ||
      w.trip ||
      w.beat !== undefined ||
      (w.left === 1 ? w.place !== undefined : w.left !== undefined || w.place !== b.id)
    )
      return false;
    parties.add(key);
    if (w.job === 'cart') {
      if (w.bld !== b.id || w.party !== undefined || (w.left ? w.path.at(-1) : w.path[0]) !== map.gate)
        return false;
    } else if (
      w.job !== 'resident' ||
      !whole(w.party!, 1, Math.max(...MAX_FLOORS)) ||
      !blds.some((h) => h.id === w.bld && h.kind === 'plot')
    )
      return false;
  }
  return true;
}

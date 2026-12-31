import {
  FIRST_AUGUST,
  POET,
  type PoetMeasure,
  type PoetVisit,
  QUIET_STEPS,
  ROOM,
  YARD,
} from '../data/episodes/five';
import { LOAD } from '../data/goods';
import type { ScenarioDef, When } from '../data/scenarios/form';
import { STORY_EVERY } from '../data/story';
import { POET_GUIDE, POET_WORDS, ROAD_TROUBLE, type Trouble } from '../data/text/poet';
import { THEATRE } from '../data/theatre';
import { MONTH } from '../data/year';
import { doorsOf, dryPlaces, isJoined, neighbours, tileAt, tilesOf } from './ground';
import { FOODS } from './meals';
import { showToday } from './shows';
import { addNotice } from './story/wall';
import { theatreOf } from './theatre';
import type { Town } from './town';
import { tradeOrder } from './trade';
import type { Bld, GuideStep, ScenarioBook } from './types';
import { visitRoad } from './visitRoad';

type Walk = NonNullable<PoetVisit['walk']>;
const here = (t: Town, { x, y }: typeof ROOM) => t.bld(t.buildingAt[tileAt(t, x, y)]);
export function poetRoom(t: Town) {
  const b = here(t, ROOM);
  return b?.kind === 'plot' && b.x === ROOM.x && b.y === ROOM.y ? b : undefined;
}
export function isPoetRoom(t: Town, b: Bld) {
  const book = t.state.freePlay?.scenario;
  return book?.id === POET && book.state === 'open' && b === poetRoom(t);
}
const fresh = (way: number[], began: number): Walk => ({
  began,
  way,
  water: false,
  smoke: false,
  empty: false,
  carts: 0,
  loud: false,
});

/** Look only through doors on this step. Carts on quiet stone leave no rattle. */
function see(t: Town, walk: Walk, i: number) {
  const tile = walk.way[i];
  if (i > 0 && t.busy[tile]) {
    walk.carts++;
    if (i >= walk.way.length - QUIET_STEPS) walk.loud = true;
  }
  for (const next of neighbours(t, tile)) {
    const b = t.bld(t.buildingAt[next]);
    if (!b || b.site || !doorsOf(t, b).includes(tile)) continue;
    if (b.kind === 'kiln') walk.smoke = true;
    if (b.kind === 'food' && (!b.staffed || b.paused || !FOODS.some((g) => (b.stock[g] ?? 0) > 0)))
      walk.empty = true;
    if (b.kind === 'fountain' && !b.paused && !dryPlaces(t).has(b.id)) walk.water = true;
  }
}

function trouble(walk: Walk): Trouble | undefined {
  if (walk.smoke) return 'smoke';
  if (walk.empty) return 'empty';
  if (walk.loud) return 'loud';
  if (!walk.water) return 'water';
}

/** The preview uses the same eyes as the guest. It never gives credit for a visit. */
export function poetRoad(t: Town): { way?: number[]; problem?: Trouble; carts?: number } {
  const room = poetRoom(t);
  if (!room) return { problem: 'home' };
  const way = visitRoad(t, room);
  if (!way) return { problem: 'road' };
  if (!room.live || room.site) return { way, problem: 'home' };
  const walk = fresh(way, t.state.tick);
  for (let i = 0; i < way.length; i++) see(t, walk, i);
  return { way, problem: trouble(walk), carts: walk.carts };
}

type Play = { t: Town; book: ScenarioBook; def: ScenarioDef };
const listeners = ({ t, book }: Play) => {
  const reading = book.poet?.reading;
  if (!reading) return 0;
  const hall = theatreOf(t);
  return hall?.id === reading.theatre && isJoined(t, [t.map.gate], doorsOf(t, hall)) ? reading.listeners : 0;
};
export const POET_MEASURES = {
  quietRoad: ({ t, book }: Play) => Number(!!book.poet && !poetRoad(t).problem),
  poetHome: ({ t, book }: Play) => Number(book.poet?.arrived !== undefined && !poetRoad(t).problem),
  poetAudience: listeners,
  readingBooked: (f: Play) => {
    if (!f.book.poet) return 0;
    const hall = theatreOf(f.t)?.theatre;
    const target = f.def.goals.find((g) => g.main && g.measure === 'poetAudience');
    return Number(
      !!hall &&
        (hall.programme.includes('reading') ||
          hall.called?.show === 'reading' ||
          (!!target && listeners(f) >= target.of)),
    );
  },
  potsSold: ({ book }: Play) => Math.floor((book.poet?.sold ?? 0) / LOAD),
  oldKiln: ({ t, book }: Play) => {
    const b = book.poet && here(t, YARD);
    return Number(b?.kind === 'kiln' && !b.site && b.x === YARD.x && b.y === YARD.y);
  },
} satisfies Record<PoetMeasure, (f: Play) => number>;

function roadGuide(t: Town, step: GuideStep): GuideStep {
  const { problem, way } = poetRoad(t);
  const place = tileAt(t, ROOM.x, ROOM.y);
  const onWalk = (b: Bld) => doorsOf(t, b).some((tile) => way?.includes(tile));
  const point = (key: keyof typeof POET_GUIDE, at = place) => ({
    id: `poet-${key}`,
    ...POET_GUIDE[key],
    place: at,
    done: false,
  });
  if (problem === 'home') {
    if (way) return point('settling');
    const obstacle = tilesOf(t, { ...ROOM, kind: 'plot' }).find((n) => t.buildingAt[n] || t.state.roads[n]);
    return obstacle === undefined ? point('home') : point('clear', obstacle);
  }
  if (problem === 'smoke') {
    const kilns = t.listOf('kiln', ['kiln']);
    const old = kilns.find((b) => !b.site && onWalk(b));
    if (old && kilns.some((b) => !onWalk(b))) return point('remove', tileAt(t, old.x, old.y));
    return { ...step, place };
  }
  if (problem === 'water' && t.listOf('fountain', ['fountain']).some((b) => b.site && onWalk(b)))
    return point('building');
  return problem ? point(problem) : step;
}

export function poetGuide(f: Play, step: GuideStep, least: When['least'] = {}): GuideStep {
  const { t, book, def } = f;
  if (least.quietRoad) return roadGuide(t, step);
  if (!t.listOf('kiln', ['kiln']).length) {
    const sales = def.goals.find((g) => g.main && g.measure === 'potsSold');
    if (sales && POET_MEASURES.potsSold(f) < sales.of)
      return { id: 'poet-kiln', ...POET_GUIDE.kiln, done: false };
  }
  const hall = theatreOf(t);
  if (!hall) return { id: 'poet-theatre', ...POET_GUIDE.theatre, done: false };
  const place = tileAt(t, hall.x, hall.y);
  if (!isJoined(t, [t.map.gate], doorsOf(t, hall), true))
    return { id: 'poet-theatre-road', ...POET_GUIDE.theatreRoad, place, done: false };
  if (!hall.work?.done) return { id: 'poet-stage', ...POET_GUIDE.stage, place, done: false };
  if (least.readingBooked) {
    // December leaves time for the first visit. Once the cart has set out, its day is locked.
    const days = showToday(t)!.days.filter((d) => !d.booked && d.tick > t.state.tick + THEATRE.rehearsal);
    if (days.some((d) => d.month === 12 && d.tick < book.ends * MONTH)) return { ...step, place };
    const next = days.sort((a, b) => a.tick - b.tick)[0];
    return {
      ...step,
      place,
      task: POET_WORDS.book(next.month),
      ...(next.tick >= book.ends * MONTH && { say: POET_WORDS.late }),
    };
  }
  const grain = tradeOrder(t, 'pisae', 'grain');
  const buying = grain.kind === 'buy' && grain.loads >= 10;
  if (least.potsSold) {
    const ordered = (['pisae', 'cortona'] as const).every((partner) => {
      const { kind, loads } = tradeOrder(t, partner, 'pottery');
      return kind === 'sell' && !loads;
    });
    return {
      ...step,
      good: 'pottery',
      task: ordered ? POET_WORDS.sales : step.task,
      ...(least.potsSold === 1 && buying && { say: POET_WORDS.paid }),
    };
  }
  if (least.foodMonths) return { ...step, good: 'grain', task: buying ? POET_WORDS.grain : step.task };
  return least.poetAudience ? { ...step, place } : step;
}

/** A cut or shortcut can interrupt a step. Undo with the clock stopped leaves the walk intact. */
export function walkingTo(t: Town, walk: Walk) {
  const room = poetRoom(t);
  if (!room?.live || room.site) return;
  const way = visitRoad(t, room);
  if (way === walk.way || (way?.length === walk.way.length && way.every((tile, i) => tile === walk.way[i])))
    return room;
}

/** Check the road every tick, but count a door only when Ruso reaches it. */
export function stepPoet(t: Town, p: PoetVisit) {
  const { tick, freePlay } = t.state;
  if (tick < FIRST_AUGUST * MONTH) return;
  if (p.walk && p.arrived === undefined && !walkingTo(t, p.walk)) delete p.walk;
  if (tick % STORY_EVERY) return;
  if (p.arrived !== undefined) {
    const theatre = theatreOf(t);
    const last = theatre?.theatre?.last;
    if (theatre && last?.show === 'reading' && last.tick > p.arrived && last.tick > tick - STORY_EVERY) {
      if (p.reading?.theatre !== theatre.id || p.reading.listeners < last.locals)
        p.reading = { theatre: theatre.id, listeners: last.locals };
      addNotice(
        t,
        freePlay!,
        'deed',
        `poem-${tick}`,
        POET_WORDS.reads(last.locals),
        tileAt(t, theatre.x, theatre.y),
      );
    }
    return;
  }
  const before = p.walk;
  if (tick % MONTH === 0 && (!before || tick - before.began >= before.way.length * STORY_EVERY)) {
    const room = poetRoom(t);
    const way = room?.live && !room.site && visitRoad(t, room);
    if (!way) return;
    p.walk = fresh(way, tick);
    if (!before) addNotice(t, freePlay!, 'news', 'poet-gate', POET_WORDS.comes, t.map.gate);
  }
  const w = p.walk;
  if (!w) return;
  const i = (tick - w.began) / STORY_EVERY;
  if (i >= w.way.length) return;
  see(t, w, i);
  if (i !== w.way.length - 1) return;
  const why = trouble(w);
  if (!why) p.arrived = tick;
  if (!why || w.began === FIRST_AUGUST * MONTH)
    addNotice(
      t,
      freePlay!,
      why ? 'important' : 'deed',
      `poet-door-${tick}`,
      why ? ROAD_TROUBLE[why] : POET_WORDS.stays(i),
      w.way[i],
    );
}

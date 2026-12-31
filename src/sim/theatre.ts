import { familyName, familyOf } from '../data/families';
import { LOAD } from '../data/goods';
import { THEATRE_WORDS as words } from '../data/text/theatre';
import {
  type Back,
  FIRST_PROGRAMME,
  mostForStreet,
  type Seats,
  SHOWS,
  THEATRE,
  theatreStages,
} from '../data/theatre';
import { MONTH } from '../data/year';
import {
  doorsAt,
  doorsOf,
  gapTo,
  isJoined,
  neighbours,
  placeProblem,
  stepsAround,
  tileAt,
  tilesIn,
} from './ground';
import { countPeople } from './homes';
import { withinReach } from './places';
import { invited, showDay, theatreWish } from './shows';
import { addNotice } from './story/wall';
import { theatreBack } from './theatreLand';
import type { Town } from './town';
import type { Bld, Stock, Theatre } from './types';

export const theatreOf = (t: Town) => (t.rules.theatre ? t.listOf('theatre', ['theatre'])[0] : undefined);

export function theatreFamilies(t: Town) {
  return t.listOf('plot', ['plot']).flatMap((home) => {
    const family = familyOf(home);
    return home.live && family !== undefined
      ? [{ id: family, answer: `family:${family}`, name: familyName(family) }]
      : [];
  });
}

/** Read the choice before charging. A family must still have a Handsome house today. */
export function theatreChoice(t: Town, b: Bld, answer?: string): Partial<Theatre> | undefined {
  const done = b.work!.done;
  if (!done) return answer === undefined ? {} : undefined;
  if (done === 1) return answer === 'wood' || answer === 'stone' ? { seats: answer } : undefined;
  const family = theatreFamilies(t).find((one) => one.answer === answer)?.id;
  if (done === 2) {
    if (answer === 'actor') return { statue: 'actor' };
    if (family !== undefined) return { statue: family };
  }
  if (done === 3) {
    if (answer === 'street') return { front: 'street' };
    if (family !== undefined) return { front: family };
  }
}

export function theatreCost(back: Back, seats: Seats) {
  const stages = theatreStages(back, seats);
  const goods: Stock = {};
  let coins = 0,
    months = 0,
    labour = 0;
  for (const stage of stages) {
    coins += stage.coins;
    months += stage.months;
    labour += stage.months * stage.hands;
    for (const good of Object.keys(stage.goods) as (keyof Stock)[])
      goods[good] = (goods[good] ?? 0) + stage.goods[good]!;
  }
  return { coins, months, goods, labour, stages };
}

const STREET_DAYS = FIRST_PROGRAMME.filter((one) => one === 'street').length;
const savedByHill = (seats: Seats) => {
  const [hill, flat] = [theatreCost('north', seats), theatreCost('arches', seats)];
  return {
    coins: flat.coins - hill.coins,
    loads: ((flat.goods.stone ?? 0) - (hill.goods.stone ?? 0)) / LOAD,
    months: flat.months - hill.months,
  };
};

/** People that the town still lacks before it may begin this stage. The first one waits for nobody. */
export const lacksPeople = (t: Town, stage: number) =>
  stage ? Math.max(0, THEATRE.people[stage] - countPeople(t)) : 0;

/** A street carries people. Sound crosses the gardens too. */
export const hearsTheatre = (home: Bld, { x, y }: Pick<Bld, 'x' | 'y'>) =>
  Math.max(home.x - x - THEATRE.side + 1, home.y - y - THEATRE.side + 1, x - home.x - 1, y - home.y - 1) <=
  THEATRE.noise;

export function theatreAt(t: Town, x: number, y: number, seats: Seats = 'wood') {
  if (!t.rules.theatre) return;
  const back = theatreBack(t.map, x, y);
  const problem = placeProblem(t, 'theatre', x, y);
  /** Tiles that the street still lacks. Null: no street can come here. */
  const street = problem === 'street' ? gapTo(t, new Set(tilesIn(t, x, y, THEATRE.side))) : [];
  // Without a street people start where the new one would leave the old one.
  const doors = !back
    ? []
    : street?.length
      ? neighbours(t, street[0]).filter((tile) => t.state.roads[tile])
      : doorsAt(t, x, y, THEATRE.side);
  const onNew = street?.length ?? 0;
  const near = stepsAround(t, doors, Math.max(0, THEATRE.shops[1] - onNew));
  const walk = stepsAround(t, doors, Math.max(0, SHOWS.reading.reach - onNew));
  const homes = t.listOf('plot', ['plot']).filter((h) => h.live);
  return {
    problem,
    street,
    back,
    gate: isJoined(t, [t.map.gate], doors, true),
    slope: theatreCost('north', seats),
    arches: theatreCost('arches', seats),
    /** The street chooses until the player does: so many days a year, for so many coins at the most. */
    year: { days: STREET_DAYS, upTo: mostForStreet(STREET_DAYS, 1) },
    /** What the hill saves here, in one sentence. Empty on level ground. */
    saves: back && back !== 'arches' ? words.saves(savedByHill(seats)) : '',
    hear: homes.filter((h) => hearsTheatre(h, { x, y })).map((h) => h.id),
    wishes: homes.filter((h) => theatreWish(t, h) && doorsOf(t, h).some((d) => walk.has(d))).map((h) => h.id),
    shops: t
      .listOf('theatre shops', ['food', 'goods', 'marketHall'])
      .filter((b) => doorsOf(t, b).some((d) => near.has(d)))
      .map((b) => b.id),
  };
}

/** Points are read with the view, so a change of stage, demolition or a show changes them immediately. */
export function theatreBeauty(t: Town, tile: number) {
  const b = theatreOf(t);
  if (!b?.work?.done || showDay(t, b)) return 0;
  const x = tile % t.map.size,
    y = Math.floor(tile / t.map.size);
  const gap = Math.max(b.x - x, b.y - y, x - b.x - THEATRE.side + 1, y - b.y - THEATRE.side + 1);
  if (gap > THEATRE.beauty) return 0;
  // The arches come with the seats. Before that there is a bank of earth.
  const shade = b.theatre!.back === 'arches' && b.work.done >= 2 && gap <= THEATRE.noise;
  const tiers = b.work.done >= 2 && b.theatre!.seats === 'stone';
  return b.work.done + Number(shade) + Number(tiers);
}

export function markTheatreStage(t: Town, b: Bld) {
  const { statue, front } = b.theatre!;
  const place = tileAt(t, b.x, b.y);
  if (b.work!.done === 3) {
    const line = typeof statue === 'number' ? words.honour(familyName(statue)) : words.lyde;
    addNotice(t, t.state.freePlay!, 'news', 'theatre-statue', line, place);
  }
  if (b.work!.done === 4) {
    const line = typeof front === 'number' ? words.first(familyName(front)) : words.neighbours;
    addNotice(t, t.state.freePlay!, 'news', 'theatre-front', line, place);
  }
}

/** Bills are in units, including goods still on a cart. Hands are needed after delivery. */
export function theatreProgress(t: Town, seats?: Seats) {
  const b = theatreOf(t);
  if (!b?.theatre || !b.work) return;
  const { done, running, ticksLeft, got } = b.work;
  const stages = theatreStages(b.theatre.back, b.theatre.seats ?? seats);
  const doors = doorsOf(t, b);
  const names = theatreFamilies(t).map(({ answer, name }) => ({ answer, name }));
  const option = (answer: 'wood' | 'stone' | 'actor' | 'street') => ({ answer, name: words[answer] });
  const answers = [
    [],
    [option('wood'), option('stone')],
    [option('actor'), ...names],
    [option('street'), ...names],
  ];
  return stages.map((stage, i) => {
    const room = THEATRE.floors[i + 1];
    const near = invited(t, b, 'play', i + 1).reduce((sum, home) => sum + home.floors, 0);
    const active = i === done && running;
    const lacks: Stock = {};
    const shortInTown: Stock = {};
    for (const good of Object.keys(stage.goods) as (keyof Stock)[]) {
      const due = stage.goods[good]! - (active ? (got[good] ?? 0) : 0);
      if (i < done || !due) continue;
      lacks[good] = due;
      const underWay = active
        ? t.state.walkers.reduce(
            (sum, w) => (w.bld === b.id && w.carry === good ? sum + (w.units || w.wanted || 0) : sum),
            0,
          )
        : 0;
      const missing = due - underWay - withinReach(t, doors, good);
      if (missing > 0) shortInTown[good] = missing;
    }
    return {
      ...stage,
      question: words.question[i],
      answers: answers[i],
      room,
      /** So many live near enough today for a play in this stage: a greater house draws from further away. With fewer than the seats a sentence says it, before he pays. */
      comes: Math.min(room, near),
      far: i >= done && near < room ? words.far(near) : '',
      /** It may begin with so many people, and so many are lacking. */
      people: i ? THEATRE.people[i] : 0,
      lacksPeople: i < done || active ? 0 : lacksPeople(t, i),
      done: i < done,
      active,
      lacks,
      shortInTown,
      ticks: i < done ? 0 : active ? ticksLeft : stage.months * MONTH,
      short: i < done || active ? 0 : Math.max(0, stage.coins + t.creditLimit - t.state.money),
      needsCrew: active && !Object.keys(lacks).length && !b.staffed,
      street: !!doors.length,
    };
  });
}

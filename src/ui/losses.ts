// What the town would lose before it happens: the homes that lose a service when a street or a building goes, and those that
// lose their quiet, their clean air or their pleasant surroundings when something new comes. It tries it out on a copy of the
// town. What herds would lose stands in losersOf() in src/sim/land.ts.
// This file knows no page. A copy takes some milliseconds, so ask once for each tile, and not in each picture.

import { ROUND_SERVICES } from '../data/buildings';
import { isFountain } from '../data/fountains';
import { ROOM } from '../data/goods';
import type { SERVICE_NAMES } from '../data/text';
import { isPleasant } from '../sim/beauty';
import { forgetGardeners } from '../sim/beautyCare';
import { doorsOf, isJoined } from '../sim/ground';
import { hasNeed } from '../sim/homes';
import { doesWorkOf } from '../sim/market';
import { homesOn } from '../sim/rounds';
import { isUnneeded } from '../sim/staff';
import { Town } from '../sim/town';
import type { State } from '../sim/types';

export type ServiceName = keyof typeof SERVICE_NAMES;
export interface Loss {
  /** Homes that lose at least one service. */
  homes: number[];
  /** What they lose, first what most homes lose. */
  services: ServiceName[];
  /** Other buildings that lose their way to the gate. */
  places: number[];
}

/** What a town gives to each home, and which buildings have a way to the gate. */
interface Served {
  homes: Map<number, Set<ServiceName>>;
  joined: Set<number>;
}
function servedIn(t: Town): Served {
  const homes = new Map<number, Set<ServiceName>>();
  for (const b of t.state.blds) {
    if (b.kind !== 'plot' || !b.live) continue;
    const has = new Set<ServiceName>();
    if (b.at.water !== undefined) has.add(isFountain(t.bld(b.at.water)?.kind) ? 'fountain' : 'water');
    if (b.at.shrine !== undefined) has.add('shrine');
    if (b.at.baths !== undefined) has.add('baths');
    if (t.rules.beauty && isPleasant(t, b)) has.add('pleasant');
    homes.set(b.id, has);
  }
  for (const beat of t.state.beats) {
    if (beat.broken) continue;
    // Nobody misses a round that brings nothing.
    const crew = ROUND_SERVICES.filter(
      (kind) =>
        !isUnneeded(t, kind) && t.state.blds.some((b) => doesWorkOf(b, kind) && b.beats.includes(beat.id)),
    );
    for (const id of homesOn(t, beat.tiles)) for (const kind of crew) homes.get(id)?.add(kind);
  }
  const joined = new Set(
    t.state.blds
      // A well needs no cart.
      .filter((b) => ROOM[b.kind] && isJoined(t, [t.map.gate], doorsOf(t, b)))
      .map((b) => b.id),
  );
  return { homes, joined };
}

const copyOf = (t: Town) => new Town(t.map, structuredClone(t.state) as State);

/** The town as it is, with its rounds and errands shared out now. It stays until the layout changes, a family moves in or
 * a building begins or stops to work. */
let known: { town: Town; key: string; served: Served } | undefined;
const keyOf = (t: Town) =>
  [
    t.revision,
    ...t.state.blds.map((b) => (b.live ? b.floors : -1) + (b.site ? 0.5 : 0) + (b.staffed ? 0.25 : 0)),
  ].join();
function servedNow(t: Town) {
  const key = keyOf(t);
  if (known?.town !== t || known.key !== key) {
    const copy = copyOf(t);
    copy.rebuild();
    known = { town: t, key, served: servedIn(copy) };
  }
  return known.served;
}

/** What goes away with the street or the building on this tile. Null if nothing would be removed. */
export function lossOf(t: Town, tile: number): Loss | null {
  const gone = t.buildingAt[tile];
  const copy = copyOf(t);
  if (!copy.remove(tile)) return null;
  const [before, after] = [servedNow(t), servedIn(copy)];
  const count = new Map<ServiceName, number>();
  const homes: number[] = [];
  for (const [id, had] of before.homes) {
    const has = after.homes.get(id);
    // A home that goes away itself loses nothing.
    if (!has) continue;
    // From the well to the fountain is no loss.
    const lost = [...had].filter((name) => !has.has(name) && !(name === 'water' && has.has('fountain')));
    if (lost.length) homes.push(id);
    for (const name of lost) count.set(name, (count.get(name) ?? 0) + 1);
  }
  const services = [...count].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  const places = [...before.joined].filter((id) => id !== gone && !after.joined.has(id));
  return { homes, services, places };
}

// ---------- what something new costs the homes nearby ----------
/** Carts, smoke and hands that leave the gardens take these from a home. */
const COMFORTS = ['pleasant', 'quiet', 'air'] as const;
export type Comfort = (typeof COMFORTS)[number];
export interface Price {
  what: Comfort;
  homes: number[];
}
/** A Plain home does not ask for any of these, so it loses nothing. */
const ASKS_FROM = 2;
/** One home is no reason for a warning. */
const LEAST_HOMES = 2;

function comfortIn(t: Town) {
  const homes = t.state.blds.filter((b) => b.kind === 'plot' && b.live && b.q >= ASKS_FROM);
  const has = (comfort: Comfort) =>
    comfort === 'pleasant' && !t.rules.beauty ? [] : homes.filter((home) => hasNeed(t, home, comfort));
  return new Map(COMFORTS.map((comfort) => [comfort, new Set(has(comfort).map(({ id }) => id))]));
}
let calm: { town: Town; key: string; now: ReturnType<typeof comfortIn> } | undefined;

/** What most homes would lose if the player did this, on the day on which it is ready. "build" does it on a copy of the town, and
 * gives false if it is not possible. Undefined if fewer than two homes lose anything. */
export function comfortLost(t: Town, build: (copy: Town) => unknown): Price | undefined {
  const key = keyOf(t);
  if (calm?.town !== t || calm.key !== key) {
    const same = copyOf(t);
    forgetGardeners(same);
    same.rebuild();
    calm = { town: t, key, now: comfortIn(same) };
  }
  const copy = copyOf(t);
  if (!build(copy)) return undefined;
  for (const b of copy.state.blds) if (!t.bld(b.id)) b.site = 0;
  // Gardens wait some months for their gardeners. The question here is what stays.
  forgetGardeners(copy);
  copy.rebuild();
  const after = comfortIn(copy);
  const prices = COMFORTS.map((what): Price => {
    const homes = [...calm!.now.get(what)!].filter((id) => copy.bld(id) && !after.get(what)!.has(id));
    return { what, homes };
  });
  const [most] = prices.sort((a, b) => b.homes.length - a.homes.length);
  return most.homes.length >= LEAST_HOMES ? most : undefined;
}

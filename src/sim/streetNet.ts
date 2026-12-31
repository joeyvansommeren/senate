// The streets as a net of numbered tiles, and the distances along it. A town knows the distances from more than a
// thousand doors, and streets are only a small part of a large map: so a list of distances has one number for each street
// tile, and not one for each tile of the map.
import { admitsCarts, crossingAt, crossingLine, crossingsOf, streetStep } from './crossingLine';
import type { Town } from './town';

export interface StreetNet {
  /** The number of a street tile -> the tile. New streets take the next number, so these are in no order. */
  tiles: Int32Array;
  /** So many numbers are in use. */
  used: number;
  /** All street tiles in the order of the map. */
  inOrder: Int32Array;
  /** Tile -> its number, -1 = no street. */
  numberOf: Int32Array;
  /** Four for each street tile: the numbers of the tiles where you can walk to, -1 = you cannot. */
  next: Int32Array;
  /** The steps to each of them. */
  cost: Uint8Array;
  /** Only present where people and carts have different ways, or there is a ferry. */
  onFoot?: Uint8Array;
  ferry?: Uint8Array;
  /** Only the ramps where the street is higher than the land. */
  raised?: Map<number, number>;
  /** Streets on planks over a ditch: nobody steps off them to the side. */
  planks?: Set<number>;
}

/** Room for so many new street tiles before everything is made again. */
const SPARE = 128;
/** After a larger change it is quicker to make everything again. */
const FEW = 24;

/** The town keeps its net as long as it keeps distances. */
export function netOf(t: Town): StreetNet {
  if (!t.net || !t.distances.size) t.net = makeNet(t);
  return t.net;
}

/** The tiles on the four sides, in the same order as neighbours() in ground.ts: of two ways that are equally short, the
 * first one wins. -1 = the edge of the map. */
function sidesOf(size: number, tile: number) {
  const x = tile % size;
  return [
    tile >= size ? tile - size : -1,
    x < size - 1 ? tile + 1 : -1,
    tile < size * (size - 1) ? tile + size : -1,
    x > 0 ? tile - 1 : -1,
  ];
}
/** Sets the link from one street tile to the next one on this side, if somebody can walk there. */
function link(t: Town, { tiles, numberOf, next, cost }: StreetNet, at: number, side: number, to: number) {
  const steps = to >= 0 && numberOf[to] >= 0 ? streetStep(t, tiles[at], to) : 0;
  next[at * 4 + side] = steps ? numberOf[to] : -1;
  cost[at * 4 + side] = steps;
}
const streetsOf = ({ state: { roads } }: Town) => {
  const tiles: number[] = [];
  for (let tile = 0; tile < roads.length; tile++) if (roads[tile]) tiles.push(tile);
  return Int32Array.from(tiles);
};

function markDeck(t: Town, net: StreetNet, at: number) {
  const part = crossingAt(t, net.tiles[at]);
  if (!part?.water) return;
  if (!admitsCarts(part.crossing)) {
    net.onFoot ??= new Uint8Array(net.tiles.length);
    net.onFoot[at] = 1;
  }
  if (part.crossing.kind === 'ferry') {
    net.ferry ??= new Uint8Array(net.tiles.length);
    net.ferry[at] = 1;
  }
}

function planksOf({ state: { roads, freePlay } }: Town) {
  const planks = new Set<number>();
  for (const { tiles } of freePlay?.irrigation?.ditches ?? [])
    for (const tile of tiles) if (roads[tile]) planks.add(tile);
  return planks.size ? planks : undefined;
}
/** A ramp changes the price of an existing step. A lost or mended bay changes who may take it, and a ditch where you can
 * step. Remove and rejoin just those tiles, even though their street is still there. */
function changedParts(t: Town, net: StreetNet) {
  const raised = new Map<number, number>();
  const changed = new Set<number>();
  for (const c of crossingsOf(t)) {
    const { ends, water } = crossingLine(t.map, c.from, c.to, c.kind)!;
    for (const { tile, level } of ends) if (level !== t.map.height[tile]) raised.set(tile, level);
    for (const tile of water) {
      const at = net.numberOf[tile];
      if (at >= 0 && t.state.roads[tile] && !!net.onFoot?.[at] !== !admitsCarts(c)) changed.add(tile);
    }
  }
  for (const [tile, level] of net.raised ?? []) if (raised.get(tile) !== level) changed.add(tile);
  for (const [tile, level] of raised) if (net.raised?.get(tile) !== level) changed.add(tile);
  net.raised = raised;
  const planks = planksOf(t);
  for (const tile of planks ?? []) if (!net.planks?.has(tile)) changed.add(tile);
  for (const tile of net.planks ?? []) if (!planks?.has(tile)) changed.add(tile);
  net.planks = planks;
  return changed;
}

function makeNet(t: Town): StreetNet {
  const inOrder = streetsOf(t);
  const room = inOrder.length + SPARE;
  const net: StreetNet = {
    tiles: new Int32Array(room),
    used: inOrder.length,
    inOrder,
    numberOf: new Int32Array(t.state.roads.length).fill(-1),
    next: new Int32Array(room * 4).fill(-1),
    cost: new Uint8Array(room * 4),
  };
  net.tiles.set(inOrder);
  net.planks = planksOf(t);
  if (crossingsOf(t).length) {
    for (let i = 0; i < net.used; i++) markDeck(t, net, i);
    changedParts(t, net);
  }
  for (let at = 0; at < net.used; at++) net.numberOf[inOrder[at]] = at;
  for (let at = 0; at < net.used; at++)
    sidesOf(t.map.size, inOrder[at]).forEach((to, side) => {
      link(t, net, at, side, to);
    });
  return net;
}

// ---------- when a street changes ----------
/** Call this after a change of the streets. Most new streets are the end of a line: they make no other way shorter, so all
 * distances stay and only the new tile joins them. Distances that do change are forgotten, and made again when somebody
 * asks for them. The result is always the same as when everything is forgotten. */
export function followStreets(t: Town) {
  const { net, distances } = t;
  const { roads } = t.state;
  const changed: number[] = [];
  const parts =
    net && (net.raised || net.planks || crossingsOf(t).length || t.state.freePlay?.irrigation)
      ? changedParts(t, net)
      : undefined;
  if (net && distances.size)
    for (let tile = 0; tile < roads.length && changed.length <= FEW; tile++)
      if (net.numberOf[tile] >= 0 !== !!roads[tile]) changed.push(tile);
  if (net && parts) for (const tile of parts) if (roads[tile] && net.numberOf[tile] >= 0) changed.push(tile);
  if (!net || !distances.size || changed.length > FEW || net.used + changed.length > net.tiles.length) {
    distances.clear();
    t.net = null;
    return;
  }
  if (!changed.length) return;
  // If a whole branch disappears, only ways that went on beyond it need a new search.
  const leaving = new Set(changed.filter((tile) => net.numberOf[tile] >= 0));
  for (const tile of leaving) {
    distances.delete(tile);
    if (net.onFoot) distances.delete(~tile);
    removeStreet(t, net, tile, leaving);
  }
  for (const tile of changed)
    if (roads[tile]) {
      distances.delete(tile);
      if (net.onFoot) distances.delete(~tile);
      addStreet(t, net, tile);
    }
  net.inOrder = streetsOf(t);
}

function addStreet(t: Town, net: StreetNet, tile: number) {
  const at = net.used++;
  net.tiles[at] = tile;
  net.numberOf[tile] = at;
  markDeck(t, net, at);
  linkAround(t, net, tile, at);
  for (const [from, known] of t.distances) {
    if (from >= 0 && net.onFoot?.[at]) continue;
    if (!known.join(at)) t.distances.delete(from);
  }
}
function removeStreet(t: Town, net: StreetNet, tile: number, leaving: Set<number>) {
  const at = net.numberOf[tile];
  for (const [from, known] of t.distances) if (!known.leave(at, leaving)) t.distances.delete(from);
  net.numberOf[tile] = -1;
  linkAround(t, net, tile, at);
}
/** Sets the links between a tile and its four sides, in both directions. */
function linkAround(t: Town, net: StreetNet, tile: number, at: number) {
  const isStreet = net.numberOf[tile] >= 0;
  sidesOf(t.map.size, tile).forEach((other, side) => {
    link(t, net, at, side, isStreet ? other : -1);
    const beside = other < 0 ? -1 : net.numberOf[other];
    // Seen from there, this tile lies on the opposite side.
    if (beside >= 0) link(t, net, beside, (side + 2) % 4, tile);
  });
}

/** Distances from the nearest of some tiles. */
export class Distances {
  /** By the number of a street tile: steps to it, the number of the tile before it on the shortest way, and how many tiles
   * that way has after the first one. A step uphill counts double, so steps and tiles are not the same. -1 = no way. */
  private far: Int16Array;
  private from: Int32Array;
  private count: Int16Array;

  constructor(
    private net: StreetNet,
    sources: number[],
    cart = false,
    avoid?: number,
  ) {
    const { tiles, numberOf, next, cost } = net;
    const blocked = cart ? net.onFoot : undefined;
    const skip = avoid === undefined ? -1 : numberOf[avoid];
    const far = new Int16Array(tiles.length).fill(-1);
    const from = new Int32Array(tiles.length).fill(-1);
    const count = new Int16Array(tiles.length).fill(-1);
    // One list of tiles for each distance, so that the nearest tiles always come first.
    const rings: number[][] = [[]];
    for (const tile of sources)
      if (numberOf[tile] >= 0 && !blocked?.[numberOf[tile]] && numberOf[tile] !== skip)
        rings[0].push(numberOf[tile]);
    for (const at of rings[0]) {
      far[at] = 0;
      count[at] = 0;
    }
    for (let distance = 0; distance < rings.length; distance++)
      for (const at of rings[distance] ?? []) {
        // A shorter way to this tile was found in the meantime.
        if (far[at] !== distance) continue;
        for (let link = at * 4; link < at * 4 + 4; link++) {
          const to = next[link];
          if (to < 0 || to === skip || blocked?.[to]) continue;
          const steps = distance + cost[link];
          if (far[to] >= 0 && steps >= far[to]) continue;
          far[to] = steps;
          from[to] = at;
          count[to] = count[at] + 1 + (net.ferry?.[at] ?? 0);
          rings[steps] ??= [];
          rings[steps].push(to);
        }
      }
    this.far = far;
    this.from = from;
    this.count = count;
  }

  /** A new street tile joins. False if it changes a way that was there: then these distances are of no use any more. */
  join(at: number): boolean {
    const { next, cost } = this.net;
    const { far } = this;
    let steps = Number.POSITIVE_INFINITY;
    let before = -1;
    let isClear = true;
    for (let link = at * 4; link < at * 4 + 4; link++) {
      const beside = next[link];
      if (beside < 0 || far[beside] < 0) continue;
      const here = far[beside] + cost[beside * 4 + ((link + 2) % 4)];
      if (here > steps) continue;
      // Of equally short ways the one over the nearest tile is found first. Of two tiles that are equally near, nobody
      // knows which one comes first.
      if (here === steps && far[beside] >= far[before]) {
        if (far[beside] === far[before]) isClear = false;
        continue;
      }
      isClear = true;
      steps = here;
      before = beside;
    }
    // Nobody comes here, so nobody goes on from here.
    if (before < 0) return true;
    if (!isClear) return false;
    for (let link = at * 4; link < at * 4 + 4; link++) {
      const beside = next[link];
      if (beside >= 0 && (far[beside] < 0 || steps + cost[link] <= far[beside])) return false;
    }
    far[at] = steps;
    this.from[at] = before;
    this.count[at] = this.count[before] + 1 + (this.net.ferry?.[before] ?? 0);
    return true;
  }
  /** A street tile goes away. False if a way led over it. */
  leave(at: number, leaving: Set<number>): boolean {
    const { next } = this.net;
    for (let link = at * 4; link < at * 4 + 4; link++)
      if (next[link] >= 0 && this.from[next[link]] === at && !leaving.has(this.net.tiles[next[link]]))
        return false;
    this.far[at] = -1;
    this.from[at] = -1;
    this.count[at] = -1;
    return true;
  }

  /** Steps to this tile, -1 = no way. */
  stepsTo(tile: number) {
    const at = this.net.numberOf[tile];
    return at < 0 ? -1 : this.far[at];
  }
  /** Tiles on the way to this tile, without the first one. -1 = no way. */
  tilesTo(tile: number) {
    const at = this.net.numberOf[tile];
    return at < 0 ? -1 : this.count[at];
  }
  /** The tile before this one on the shortest way, -1 = there is none. */
  tileBefore(tile: number) {
    const at = this.net.numberOf[tile];
    return at < 0 || this.from[at] < 0 ? -1 : this.net.tiles[this.from[at]];
  }
  /** Steps to every tile of the map. It makes a new list each time, so ask stepsTo() for only a few tiles. */
  get steps(): Int16Array {
    const steps = new Int16Array(this.net.numberOf.length).fill(-1);
    for (const tile of this.net.inOrder) steps[tile] = this.stepsTo(tile);
    return steps;
  }
  get bytes() {
    return this.far.byteLength + this.from.byteLength + this.count.byteLength;
  }
}

// What ties a town to the land of the map of Italy: its last street goes on as a path, and at Comum a street runs out into the
// lake as a jetty. Each saved town has its own streets, so all of this is found from the town itself.
import { bendAt, dice, hills, mix, near, toLine } from './italyChance';
import { LAKE_BEND, LAKES, type Point, ROADS, type Site } from './italyShape';

/** Tiles of a town, and the place of each tile on the map, away from the middle of the town. */
export interface TownPlan {
  houses: Point[];
  streets: Point[];
  onMap: (tile: Point) => Point;
}
/** Where a street leaves the town, and the way in which it goes on, one tile far. */
interface End {
  at: Point;
  way: Point;
  /** The place of the road of the land that it reaches. */
  road?: Point;
}
export interface TownTies {
  /** Where the middle of the town stands on the land. */
  middle: Point;
  ends: End[];
  /** The last stone of the street that becomes a jetty, and how many pixels it is from there to the water. */
  landing?: { at: Point; toWater: number };
}

const STEPS: Point[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const nameOf = ([x, y]: Point) => `${x},${y}`;

/** The streets that belong to the town: a house stands beside it. The others are roads through the land,
 * and at the rim of the picture they would end like a cut. */
export function townStreets(houses: readonly Point[], streets: readonly Point[]): Point[] {
  const beside = new Set<string>();
  for (const [x, y] of houses)
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) beside.add(nameOf([x + i, y + j]));
  return streets.filter((tile) => beside.has(nameOf(tile)));
}

/** Pixels of the ground from here to the nearest lake, less than 0 in the water. */
export function toLake(x: number, y: number) {
  const [wx, wy] = bendAt(x, y);
  let least = 1e3;
  for (const line of LAKES)
    for (let k = 0; k + 1 < line.length; k++) {
      toLine(x + wx * LAKE_BEND, y + wy * LAKE_BEND, line[k], line[k + 1]);
      least = Math.min(least, near.far - mix(line[k][2], line[k + 1][2], near.part));
    }
  return least;
}

/** A town at a lake moves so far to the upper left until a street of it stands at the water. */
export const LAKE_MOVES = 60;
/** So much shore stays between the last house and the water. */
const SHORE = 7;

/** Finds the place of a town at one of the spots of a site, and how it hangs together with the land. */
export function tieTown(site: Site, spot: number, { houses, streets, onMap }: TownPlan): TownTies {
  const own = townStreets(houses, streets);
  const [isOwn, isStreet, isHouse] = [own, streets, houses].map((list) => new Set(list.map(nameOf)));
  let middle = site.spots[spot];
  const way = (from: Point, to: Point): Point => {
    const [a, b] = [onMap(from), onMap(to)];
    return [b[0] - a[0], b[1] - a[1]];
  };
  let landing: TownTies['landing'];
  if (site.isAtLake) {
    // All streets from which nothing of the town lies to the upper left, and no house close beside the jetty.
    const last = own.filter(
      ([x, y]) =>
        isOwn.has(nameOf([x + 1, y])) &&
        !Array.from({ length: 12 }, (_, k) => nameOf([x - 1 - k, y])).some(
          (name) => isOwn.has(name) || isHouse.has(name),
        ) &&
        ![-2, -1, 1, 2].some((j) => [1, 2, 3].some((i) => isHouse.has(nameOf([x - i, y + j])))),
    );
    search: for (let far = -LAKE_MOVES / 2; far < LAKE_MOVES; far++)
      for (const tile of last) {
        const [x, y] = onMap(tile);
        const at: Point = [middle[0] + x - far, middle[1] + y - far / 2];
        if (toLake(at[0], at[1]) > SHORE) continue;
        middle = [Math.round(middle[0] - far), Math.round(middle[1] - far / 2)];
        let toWater = 0;
        while (toWater < 30 && toLake(at[0] - toWater, at[1] - toWater / 2) > 0) toWater++;
        landing = { at, toWater };
        break search;
      }
  }
  let ends: End[] = [];
  for (const tile of own)
    for (const [i, j] of STEPS) {
      const next: Point = [tile[0] + i, tile[1] + j];
      if (isOwn.has(nameOf(next)) || !isStreet.has(nameOf(next))) continue;
      const [x, y] = onMap(tile);
      const at: Point = [middle[0] + x, middle[1] + y];
      // Two lanes beside each other are one road.
      if (ends.some((one) => Math.hypot(one.at[0] - at[0], 2 * (one.at[1] - at[1])) < 20)) continue;
      ends.push({ at, way: way(tile, next) });
    }
  // Two streets lead to the roads of the land. Another one is only a track that ends in the grass.
  ends = ends
    .map((end) => ({ ...end, road: roadFrom(end) }))
    .sort((a, b) => far(a) - far(b))
    .map((end, k) => (k < 2 ? end : { ...end, road: undefined }));
  return { middle, ends, landing };
}

const far = ({ at, road }: End) => (road ? Math.hypot(road[0] - at[0], 2 * (road[1] - at[1])) : 1e3);
/** The nearest road of the land that a street can reach without turning back. */
function roadFrom({ at: [x, y], way }: End): Point | undefined {
  let [best, least]: [Point | undefined, number] = [undefined, 150];
  for (const line of ROADS)
    for (let k = 0; k + 1 < line.length; k++)
      for (let part = 0; part < 1; part += 0.1) {
        const to: Point = [mix(line[k][0], line[k + 1][0], part), mix(line[k][1], line[k + 1][1], part)];
        const [dx, dy] = [to[0] - x, 2 * (to[1] - y)];
        const far = Math.hypot(dx, dy);
        const ahead = (dx * way[0] + dy * 2 * way[1]) / (far * Math.hypot(way[0], 2 * way[1]) || 1);
        if (far < least && ahead > 0.3) [best, least] = [to, far];
      }
  return best;
}

const STREET = [0x9c, 0x92, 0x7e];
const PATH = [0xa3, 0x93, 0x6b];
const WOOD = ['#b79a72', '#7d6246', '#4e3b2a'];

/** Draws the paths and the jetty, over the land and over the town. "corner" is the place of the canvas on the land. */
export function drawTies(pen: CanvasRenderingContext2D, [cx, cy]: Point, { ends, landing }: TownTies) {
  const dot = (x: number, y: number, wide = 1, high = 1) => {
    pen.fillRect(Math.round(x - cx), Math.round(y - cy), wide, high);
  };
  for (const end of ends) {
    const [[x, y], [wx, wy], road] = [end.at, end.way, end.road];
    // First it goes on as it came, and then it bends to the road. With no road near it is lost in the grass.
    const [bx, by] = [x + wx * 4, y + wy * 4];
    const [tx, ty] = road ?? [x + wx * 7, y + wy * 7];
    const long = Math.ceil(Math.hypot(tx - x, ty - y) * 1.3);
    for (let n = 0; n <= long; n++) {
      const part = n / long;
      const curve = (from: number, over: number, to: number) =>
        (1 - part) ** 2 * from + 2 * part * (1 - part) * over + part ** 2 * to;
      const px = curve(x, bx, tx) + (hills(n / 9, x, 260) - 0.5) * 3 * Math.min(1, n / 12);
      const py = curve(y, by, ty) + (hills(n / 9, y, 261) - 0.5) * 2 * Math.min(1, n / 12);
      if (toLake(px, py) < 3) break;
      // At the last house it is still paved. Further on grass grows in it.
      const stone = Math.max(0, 1 - n / 24);
      const thick = road ? 0.62 : 0.62 * (1 - part);
      if (stone === 0 && dice(n, Math.round(x), 262) > thick + 0.3) continue;
      const [r, g, b] = PATH.map((c, k) => Math.round(mix(c, STREET[k], stone)));
      pen.fillStyle = `rgb(${r} ${g} ${b} / ${Math.round(100 * mix(thick, 0.9, stone))}%)`;
      dot(px, py, n < 12 ? 3 : 2, n < 6 ? 2 : 1);
    }
  }
  if (!landing) return;
  const {
    at: [x, y],
    toWater,
  } = landing;
  // The street runs down to the shore, and then on planks into the lake.
  for (let n = 0; n < toWater; n++) {
    pen.fillStyle = `rgb(${STREET.join(' ')})`;
    dot(x - n, y - n / 2 - 1, 1, 3);
  }
  const PLANKS = 19;
  for (let n = toWater; n < toWater + PLANKS; n++) {
    pen.fillStyle = WOOD[0];
    dot(x - n, y - n / 2 - 1, 1, 2);
    pen.fillStyle = n % 4 ? WOOD[1] : WOOD[2];
    dot(x - n, y - n / 2 + 1, 1, n % 4 ? 1 : 2);
  }
  // A fishing boat lies at its end.
  const [hx, hy] = [Math.round(x - toWater - PLANKS + 1), Math.round(y - (toWater + PLANKS) / 2 + 5)];
  pen.fillStyle = '#5d402c';
  dot(hx, hy, 9);
  pen.fillStyle = '#a9774e';
  dot(hx + 8, hy - 1);
  dot(hx, hy - 1);
  pen.fillStyle = '#3f2c1f';
  dot(hx + 1, hy + 1, 7);
  pen.fillStyle = '#6b4c34';
  dot(hx + 4, hy - 7, 1, 7);
}

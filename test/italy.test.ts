// The map of Italy: the page paints it from a few lines, and each town must find its place on it.
import { expect, test } from 'bun:test';
import { FREE_MAPS } from '../src/data/maps';
import { SCENARIOS } from '../src/data/scenarios';
import { boatAt } from '../src/view/italyLife';
import { MORNING, paintItaly } from '../src/view/italyPaint';
import {
  BOARDS,
  CAPTION,
  COAST,
  cornerOf,
  italyFrame,
  LAKES,
  letterPlace,
  type Point,
  SAILS,
  SHEET,
  SITES,
  STORY,
  townScale,
} from '../src/view/italyShape';
import { LAKE_MOVES, tieTown, toLake, townStreets } from '../src/view/italyTies';
import { groundColours } from '../src/view/season';

/** Is this place on the land? */
function isLand(x: number, y: number) {
  let is = false;
  COAST.forEach(([ax, ay], k) => {
    const [bx, by] = COAST[(k + 1) % COAST.length];
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) is = !is;
  });
  return is;
}

test('each free map has its place, on land and away from the others', () => {
  expect(SITES.map(({ key }) => key).sort()).toEqual(FREE_MAPS.map(({ key }) => key).sort());
  for (const { x, y, wide, deep } of SITES)
    for (const turn of [0, 1, 2, 3]) {
      const [i, j] = [
        [0.6, 0],
        [0, 0.8],
        [-0.6, 0],
        [0, -0.8],
      ][turn];
      expect(isLand(x + i * wide, y + j * deep)).toBe(true);
    }
  for (const a of SITES)
    for (const b of SITES)
      if (a !== b) expect(Math.abs(a.x - b.x) > a.wide || Math.abs(a.y - b.y) > a.deep + b.deep).toBe(true);
});

test('all four places stay in view in a window of 900 x 640, and a large window sees more on all sides', () => {
  const [left, top] = cornerOf(900, 640);
  for (const { x, y, wide, deep } of SITES) {
    expect(x - wide).toBeGreaterThan(left);
    expect(x + wide).toBeLessThan(left + 900);
    expect(y - deep).toBeGreaterThan(top);
    expect(y + deep).toBeLessThan(top + 640);
  }
  expect(cornerOf(1440, 900)).toEqual([0, 0]);
  expect(cornerOf(1920, 1080)).toEqual([-240, -90]);
});

test('Comum lies on its lake: each of the first two towns stands at the foot of an arm', () => {
  const { spots } = SITES.find(({ key }) => key === 'comum')!;
  for (const [k, spot] of spots.slice(0, 2).entries()) {
    const [x, y, wide] = LAKES[k + 1].at(-1)!;
    expect(Math.abs(spot[0] - x)).toBeLessThan(80);
    expect(spot[1]).toBeGreaterThan(y);
    expect(spot[1] - y).toBeLessThan(50);
    expect(wide).toBeGreaterThan(15);
  }
});

function box(name: string, [x, y]: Point, width: number, height: number) {
  return { name, left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
}
type Box = ReturnType<typeof box>;
const overlap = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test('letters leave the centre of a copied town at the river mouth clickable (places 8)', () => {
  const site = SITES.find(({ key }) => key === 'river-mouth')!;
  const copy = box('copy', site.spots[1], 1, 1);
  for (let i = 0; i < 5; i++) {
    const tablet = box('letter', letterPlace(BOARDS[site.key], i), 48, 48);
    expect(overlap(tablet, copy), `letter ${i + 1} covers ${site.spots[1]}`).toBe(false);
  }
});

test('Comum keeps all three letters and the fifth at Pisae belongs to Her line', () => {
  const letters = (map: string) => SCENARIOS.filter((s) => s.map === map).map((s) => s.id);
  expect(letters('comum')).toEqual(['the-white-oar', 'the-weight-of-a-knot', 'the-empty-chair']);
  expect(letters('river-mouth')[4]).toBe('her-line');
});

test('four letters per place, a fifth at Pisae and five plates clear all towns, long boards and the open sheet', () => {
  // The empty ground and all three cuts cover every count, including a different count at each place.
  const towns = SITES.flatMap((site) =>
    site.spots.map((point, i) => {
      // Take the full width of a town built across the picture and the full height of one built down it.
      const w = Math.round(3000 * townScale(site, i, 3000, 400));
      const h = Math.round(1800 * townScale(site, i, 400, 1800));
      const cut = box(`${site.key} town ${i + 1}`, point, w, h);
      if (site.isAtLake) {
        // The search for a jetty moves the town twice as far upstream as downstream.
        cut.left -= LAKE_MOVES;
        cut.top -= LAKE_MOVES / 2;
        cut.right += LAKE_MOVES / 2;
        cut.bottom += LAKE_MOVES / 4;
      }
      if (!i) {
        // The stakes of an empty place replace its first town, and can be wider than that picture.
        const room = box(site.key, point, Math.round(site.wide * 1.1), Math.round(site.deep * 1.4) + 8);
        cut.left = Math.min(cut.left, room.left);
        cut.right = Math.max(cut.right, room.right);
        cut.top = Math.min(cut.top, room.top);
        cut.bottom = Math.max(cut.bottom, room.bottom);
      }
      return cut;
    }),
  );
  expect(STORY.plates).toHaveLength(5);
  for (const [width, height] of [
    [900, 640],
    [1100, 720],
    [1140, 760],
    [1280, 720],
    [1440, 900],
  ]) {
    const {
      fits,
      aside,
      room,
      corner: [left, top],
    } = italyFrame(width, height);
    // At most 142 pixels of type plus padding and borders. A second line opens towards the land on short screens.
    const board = (name: string, [x, y]: Point) =>
      box(name, [x - 85, y + (height <= 700 ? -10 : 10)], 170, 52);
    const controls = [
      box('name on hover or focus', CAPTION, 420, 64),
      board('story', STORY.board),
      ...STORY.plates.map((p, i) => box(`plate ${i + 1}`, p, 44, 44)),
    ];
    for (const { key } of SITES) {
      controls.push(board(key, BOARDS[key]));
      const pisae = key === 'river-mouth';
      expect(SCENARIOS.filter((letter) => letter.map === key).length).toBeLessThanOrEqual(pisae ? 5 : 4);
      if (pisae) controls.push(box('Pisae letter 5', letterPlace(BOARDS[key], 4), 48, 48));
      const letters = Array.from({ length: 4 }, (_, i) => letterPlace(BOARDS[key], i));
      for (const [i, p] of letters.entries()) {
        controls.push(box(`${key} letter ${i + 1}`, p, 48, 48));
        expect(p[1]).toBe(letters[0][1]);
        if (i) expect(p[0]).toBeGreaterThan(letters[i - 1][0]);
      }
    }
    if (!fits) {
      // The first letter at Pisae lies below the sheet. Keep the two-line clearance above it.
      const [, y] = letterPlace(BOARDS['river-mouth'], 0);
      expect(top + room).toBeLessThan(y - 24 - 5 - 53);
    }
    const sheet = fits
      ? box('right sheet', [left + width - SHEET.wide / 2, top + height / 2], SHEET.wide, height)
      : box('left sheet', [left + SHEET.narrow / 2, top + room / 2], SHEET.narrow, room);
    const things = [...controls, ...towns];
    for (const [i, one] of things.entries()) {
      const other = [...things.slice(i + 1), sheet].filter((b) => overlap(one, b));
      expect(
        other.map((b) => b.name),
        `${width} × ${height} – ${one.name}`,
      ).toEqual([]);
      expect(
        one.left >= left + aside && one.right <= left + width && one.top >= top && one.bottom <= top + height,
        one.name,
      ).toBe(true);
    }
  }
});

test('the boat stays on the sea, rests in the harbour, and comes back', () => {
  const seen = Array.from({ length: 400 }, (_, second) => boatAt(second));
  for (const at of seen) if (at) expect(isLand(at.x, at.y)).toBe(false);
  expect(seen.some((at) => !at)).toBe(true);
  expect(new Set(seen.map((at) => at?.isRight)).size).toBe(3);
  expect(boatAt(0)).toMatchObject({ x: SAILS[0][0], y: SAILS[0][1] });
});

test('the picture is whole, always the same, and as large as the window', () => {
  const { colours } = groundColours(MORNING);
  const { width, height, pixels } = paintItaly(colours, 900, 640);
  expect([width, height, pixels.length]).toEqual([900, 640, 900 * 640 * 4]);
  for (let at = 3; at < pixels.length; at += 4) if (pixels[at] !== 255) throw new Error(`A hole at ${at}`);
  expect(Bun.hash.crc32(paintItaly(colours, 900, 640).pixels)).toBe(Bun.hash.crc32(pixels));
  // Where Pisae can stand the land is green.
  const [left, top] = cornerOf(900, 640);
  const { x, y } = SITES.find(({ key }) => key === 'river-mouth')!;
  const at = ((y - top) * width + x - left) * 4;
  expect(pixels[at + 1]).toBeGreaterThan(pixels[at]);
  expect(pixels[at + 1]).toBeGreaterThan(pixels[at + 2]);
  // It paints twice, and a busy computer needs some seconds for that.
}, 60_000);

test('a town at Comum moves up to its water, whatever its streets are, and a jetty grows out of one of them', () => {
  const site = SITES.find(({ key }) => key === 'comum')!;
  const onMap = ([x, y]: Point): Point => [((x - y) * 20) / 3, ((x + y) * 10) / 3];
  // One street with houses on both sides, and the road goes on through the land.
  for (const long of [3, 6, 9]) {
    const streets: Point[] = Array.from({ length: 40 }, (_, k) => [k - long, 0]);
    const houses: Point[] = streets.slice(3, 2 * long).flatMap(([x]): Point[] => [
      [x, 1],
      [x, -1],
    ]);
    for (const spot of [0, 1]) {
      const { ends, landing } = tieTown(site, spot, { houses, streets, onMap });
      const { at, toWater } = landing!;
      expect(toLake(at[0], at[1])).toBeGreaterThan(-3);
      expect(toLake(at[0] - toWater - 2, at[1] - toWater / 2 - 1)).toBeLessThan(0);
      // The part that nobody lives beside is no street of the town.
      expect(townStreets(houses, streets).length).toBeLessThan(streets.length);
      expect(ends.length).toBeGreaterThan(0);
      expect(ends.filter(({ road }) => road).length).toBeLessThanOrEqual(2);
    }
  }
});

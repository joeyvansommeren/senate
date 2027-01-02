// The small map in the corner, when the town is larger than the screen. It shows land, streets, homes, the gate, what
// the screen shows now, and a sign where something is wrong. A click or a drag goes there.
// It is cheap: land and town are drawn only when they change, and nothing is drawn while the map stands still.
import { TERRAIN } from '../data/terrain';
import { SMALL_MAP } from '../data/text';
import { crossingsOf } from '../sim/crossingLine';
import { inside, tileAt, tilesOf, xyOf } from '../sim/ground';
import { ruinsOf } from '../sim/ruins';
import type { Town } from '../sim/town';
import { snowNow } from '../sim/weather';
import {
  groundUnder,
  middleOf,
  onLevel0,
  screenRect,
  TILE_X,
  TILE_Y,
  toPicture,
  turned,
} from '../view/camera';
import { surfaceAt } from '../view/height';
import { landOf } from '../view/lands';
import { $ } from './dom';
import { game } from './game';
import { freeMiddle } from './look';
import { mapMoved } from './pointer';
import { troublesNow } from './troubles';

const WIDTH = 180;
const HEIGHT = WIDTH / 2;
/** Room round the land for the signs at its edge. */
const EDGE = 4;
const FINE = 2;
/** Two signs closer than this are one sign. */
const SIGN = 11;

const COLOURS = {
  land: '#b8bf9b',
  water: '#5f97a2',
  wood: '#7f8c67',
  clay: '#d09f81',
  farmland: '#ecd08e',
  rock: '#bcb5a5',
  mountain: '#89847a',
  sand: '#e4d4b2',
  /** Laid over the land once for each level, so that high ground is darker. */
  height: 'rgba(107, 74, 38, 0.11)',
  /** Laid over the land in winter. */
  snow: 'rgba(246, 243, 234, 0.58)',
  street: '#7f6b57',
  home: '#873d33',
  other: '#5e4f42',
  ink: '#2a1d17',
  quarter: 'rgba(42, 29, 23, 0.45)',
  sign: '#873d33',
  paper: '#fbf5e4',
  reach: '#346072',
};
const LAND: Record<number, string> = {
  [TERRAIN.water]: COLOURS.water,
  [TERRAIN.ford]: COLOURS.water,
  [TERRAIN.sea]: COLOURS.water,
  [TERRAIN.fish]: COLOURS.water,
  [TERRAIN.wood]: COLOURS.wood,
  [TERRAIN.clay]: COLOURS.clay,
  [TERRAIN.farmland]: COLOURS.farmland,
  [TERRAIN.rock]: COLOURS.rock,
  [TERRAIN.mountain]: COLOURS.mountain,
  [TERRAIN.sand]: COLOURS.sand,
};

/** M shows or hides it. Until then it comes by itself. */
let wanted: boolean | undefined;
let canvas: HTMLCanvasElement;
const land = document.createElement('canvas');
const town = document.createElement('canvas');
let landKey = '';
let townKey = '';
let lookKey = '';

/** Everything that the player built, with the fields, against what the screen can show at this size. */
function isLarger(t: Town) {
  const { view } = game;
  const { scale } = view.world;
  const { width, height } = view.app.screen;
  const feet = t.state.blds
    .filter((b) => b.kind !== 'conduit')
    .map((b) => middleOf(view, t, tileAt(t, b.x, b.y)));
  const spread = (side: 0 | 1) => {
    const all = feet.map((foot) => foot[side]);
    return all.length ? Math.max(...all) - Math.min(...all) : 0;
  };
  return spread(0) * scale.x > width - $('tools').offsetWidth || spread(1) * scale.y > height;
}
export const hasSmallMap = () => !$('small').hidden;
export function toggleSmallMap() {
  wanted = !hasSmallMap();
  refreshSmallMap();
}
export const forgetSmallMap = () => {
  wanted = undefined;
};

/** Pixels of the small map for one tile, along each half of its shape. */
const partOf = (t: Town) => (WIDTH - 2 * EDGE) / (2 * t.map.size);
/** From a point of the map, already turned, to the small map. */
const spot = (t: Town, a: number, b: number): [number, number] => [
  WIDTH / 2 + (a - b) * partOf(t),
  EDGE / 2 + ((a + b) * partOf(t)) / 2,
];
/** The middle of a tile. The small map is flat, so its height does not count. */
const spotOf = (t: Town, tile: number) => {
  const [x, y] = xyOf(t, tile);
  return spot(t, ...turned(x + 0.5, y + 0.5, t.map.size, game.view.turn));
};
/** From the large picture to the small map. */
const small = (t: Town, px: number, py: number) =>
  spot(t, (px / TILE_X + py / TILE_Y) / 2, (py / TILE_Y - px / TILE_X) / 2);

function penOf(box: HTMLCanvasElement) {
  if (box.width !== WIDTH * FINE) {
    box.width = WIDTH * FINE;
    box.height = HEIGHT * FINE;
  }
  const pen = box.getContext('2d')!;
  pen.setTransform(FINE, 0, 0, FINE, 0, 0);
  pen.clearRect(0, 0, WIDTH, HEIGHT);
  return pen;
}
/** Tiles in one colour, in the order of the map or of the buildings. Tiles that follow each other in a row are one long
 * shape: one path with all tiles of a large map would take the browser seconds. The shapes reach a little over each
 * other, so that no light shines between them. */
function fillTiles(pen: CanvasRenderingContext2D, t: Town, tiles: number[], colour: string, over = 0.15) {
  const { size } = t.map;
  pen.fillStyle = colour;
  for (let i = 0; i < tiles.length; i++) {
    const [x, y] = [tiles[i] % size, Math.floor(tiles[i] / size)];
    let wide = 1;
    while (tiles[i + 1] === tiles[i] + 1 && x + wide < size) {
      wide++;
      i++;
    }
    const corners = [
      [x - over, y - over],
      [x + wide + over, y - over],
      [x + wide + over, y + 1 + over],
      [x - over, y + 1 + over],
    ].map(([cx, cy]) => spot(t, ...turned(cx, cy, size, game.view.turn)));
    pen.beginPath();
    corners.forEach(([sx, sy], corner) => {
      if (corner) pen.lineTo(sx, sy);
      else pen.moveTo(sx, sy);
    });
    pen.fill();
  }
}

function drawLand(t: Town, isWhite: boolean) {
  const pen = penOf(land);
  const colours = { ...LAND, ...landOf(t.map)?.smallMap };
  const byColour = new Map<string, number[]>([[COLOURS.land, []]]);
  t.map.terrain.forEach((kind, tile) => {
    const colour = colours[kind] ?? COLOURS.land;
    const tiles = byColour.get(colour);
    if (tiles) tiles.push(tile);
    else byColour.set(colour, [tile]);
  });
  for (const [colour, tiles] of byColour) fillTiles(pen, t, tiles, colour);
  const { height } = t.map;
  const highest = height.reduce((most, level) => Math.max(most, level), 0);
  for (let level = 1; level <= highest; level++) {
    const high: number[] = [];
    height.forEach((own, tile) => {
      if (own >= level) high.push(tile);
    });
    fillTiles(pen, t, high, COLOURS.height, 0);
  }
  if (!isWhite) return;
  const dry = [...t.map.terrain.keys()].filter((tile) => LAND[t.map.terrain[tile]] !== COLOURS.water);
  fillTiles(pen, t, dry, COLOURS.snow, 0);
}

function drawTown(t: Town) {
  const pen = penOf(town);
  const { roads, blds } = t.state;
  const streets = roads.flatMap((road, tile) => (road ? [tile] : []));
  fillTiles(pen, t, streets, COLOURS.street, 0.2);
  drawCrossings(pen, t);
  // Homes are full, other buildings are only a line, so that nobody needs the colour.
  const homes = blds.filter((b) => b.kind === 'plot');
  fillTiles(
    pen,
    t,
    homes.flatMap((b) => tilesOf(t, b)),
    COLOURS.home,
    0,
  );
  const others = blds.filter((b) => b.kind !== 'plot').flatMap((b) => tilesOf(t, b));
  fillTiles(pen, t, others, COLOURS.other, 0);
}
/** Bridges are a line from bank to bank, also before they are ready. A ferry is a line of points. */
function drawCrossings(pen: CanvasRenderingContext2D, t: Town) {
  for (const { kind, from, to } of crossingsOf(t)) {
    pen.beginPath();
    pen.moveTo(...spotOf(t, from));
    pen.lineTo(...spotOf(t, to));
    pen.setLineDash(kind === 'ferry' ? [1.5, 1.5] : []);
    pen.lineWidth = 2;
    pen.strokeStyle = COLOURS.ink;
    pen.stroke();
  }
  pen.setLineDash([]);
}
/** A small arch. */
function drawGate(pen: CanvasRenderingContext2D, t: Town) {
  const [x, y] = spotOf(t, t.map.gate);
  pen.beginPath();
  pen.arc(x, y - 4, 4, Math.PI, 0);
  pen.lineTo(x + 4, y + 2);
  pen.lineTo(x - 4, y + 2);
  pen.closePath();
  pen.fillStyle = COLOURS.paper;
  pen.fill();
  pen.lineWidth = 1.75;
  pen.strokeStyle = COLOURS.ink;
  pen.stroke();
}

/** While somebody holds the tower of an aqueduct: all springs, and the line from the chosen one. With a quarry all faces, and with
 * another tool that needs a certain ground the nearest places without a street. */
function drawPlaces(pen: CanvasRenderingContext2D, t: Town) {
  const { springs = [], line = [], faces = [] } = game.view.hints;
  const near = game.view.nearPlaces.map(({ tile }) => tile);
  pen.beginPath();
  for (const tile of line) pen.lineTo(...spotOf(t, tile));
  pen.lineWidth = 2;
  pen.strokeStyle = COLOURS.reach;
  pen.stroke();
  for (const { tile } of springs) {
    pen.beginPath();
    pen.arc(...spotOf(t, tile), 4, 0, 2 * Math.PI);
    pen.fillStyle = COLOURS.paper;
    pen.fill();
    pen.stroke();
  }
  pen.strokeStyle = COLOURS.ink;
  pen.lineWidth = 1.5;
  for (const tile of [...faces, ...near]) {
    pen.beginPath();
    pen.arc(...spotOf(t, tile), 3, 0, 2 * Math.PI);
    pen.fillStyle = COLOURS.paper;
    pen.fill();
    pen.stroke();
  }
}

function drawSigns(pen: CanvasRenderingContext2D, t: Town) {
  const drawn: [number, number][] = [];
  for (const { ids, beat, crossing, ruin, tile: place } of troublesNow()) {
    const cut = beat !== undefined && t.state.beats.find(({ id }) => id === beat)?.tiles;
    const burnt = ruinsOf(t).find(({ id }) => id === ruin);
    // What is no building has one tile of its own.
    const own = burnt
      ? tileAt(t, burnt.x, burnt.y)
      : (crossingsOf(t).find(({ id }) => id === crossing)?.from ?? place);
    const tiles =
      own !== undefined
        ? [own]
        : cut
          ? [cut.find((tile) => !t.state.roads[tile]) ?? cut[0]]
          : ids.flatMap((id) => {
              const b = t.bld(id);
              return b ? [tileAt(t, b.x, b.y)] : [];
            });
    for (const tile of tiles) {
      const at = spotOf(t, tile);
      const x = Math.min(WIDTH - SIGN / 2, Math.max(SIGN / 2, at[0]));
      const y = Math.min(HEIGHT - SIGN / 2, Math.max(SIGN / 2, at[1]));
      if (drawn.some(([dx, dy]) => Math.hypot(dx - x, dy - y) < SIGN)) continue;
      drawn.push([x, y]);
      pen.beginPath();
      pen.roundRect(Math.round(x) - SIGN / 2, Math.round(y) - SIGN / 2, SIGN, SIGN, 1);
      pen.fillStyle = COLOURS.sign;
      pen.fill();
      pen.lineWidth = 1;
      pen.strokeStyle = COLOURS.paper;
      pen.stroke();
      pen.fillStyle = COLOURS.paper;
      pen.fillRect(x - 0.75, y - 3.25, 1.5, 4);
      pen.fillRect(x - 0.75, y + 1.75, 1.5, 1.5);
    }
  }
}

/** Is it there now? The other panels make room for it. */
export function refreshSmallMap() {
  const box = $('small');
  // The nearest rock may lie outside the screen, and so may good ground without a street. Then the map is there.
  const isAsked = game.tool === 'quarry' || game.view.nearPlaces.length > 0;
  const isThere = wanted ?? (innerHeight >= 740 && (isAsked || isLarger(game.town)));
  if (box.hidden === !isThere) return;
  box.hidden = !isThere;
  document.body.classList.toggle('mapped', isThere);
  lookKey = '';
}

/** In each picture. Most of the time it finds nothing to do. */
export function drawSmallMap() {
  if ($('small').hidden) return;
  const { town: t, view } = game;
  const { x, y, scale } = view.world;
  const { width, height } = view.app.screen;
  const signs = troublesNow()
    .map(({ key, ids }) => key + ids)
    .join();
  // The white covers it a little, in one step: this map is no window.
  const isWhite = snowNow(t) > 0.5;
  const layout = [isWhite, t.map.key, view.turn, t.revision, t.state.story?.began].join();
  const quarters = view.quarters.map(({ name, tiles }) => `${name}${tiles.length}`);
  const { springs, line, faces } = view.hints;
  const look = [
    layout,
    x,
    y,
    scale.x,
    width,
    height,
    signs,
    springs?.length,
    line,
    `faces ${faces} ${view.nearPlaces.map(({ tile }) => tile)}`,
    ...quarters,
  ].join();
  if (look === lookKey) return;
  lookKey = look;
  const landNow = `${isWhite} ${t.map.key} ${view.turn} ${t.state.cleared?.join() ?? ''} ${Object.keys(t.state.levelled ?? {}).join()}`;
  if (landKey !== landNow) {
    landKey = landNow;
    drawLand(t, isWhite);
  }
  if (townKey !== layout) {
    townKey = layout;
    drawTown(t);
  }
  const pen = penOf(canvas);
  pen.drawImage(land, 0, 0, WIDTH, HEIGHT);
  pen.drawImage(town, 0, 0, WIDTH, HEIGHT);
  // Perhaps the screen shows another part of the town now.
  for (const { tiles } of view.quarters) fillTiles(pen, t, tiles, COLOURS.quarter, 0.2);
  const seen = screenRect(view);
  // The frame lies round the place in the middle of the screen, as a click on it would bring it there.
  const [mx, my] = freeMiddle();
  const middle = toPicture(view, mx, my);
  const up = groundUnder(view, t, middle.x, middle.y)?.up ?? 0;
  const [left, top] = small(t, seen.left, seen.top + up);
  const [right, bottom] = small(t, seen.right, seen.bottom + up);
  pen.strokeStyle = COLOURS.paper;
  pen.lineWidth = 3.5;
  pen.strokeRect(left, top, right - left, bottom - top);
  pen.strokeStyle = COLOURS.ink;
  pen.lineWidth = 1.5;
  pen.strokeRect(left, top, right - left, bottom - top);
  drawGate(pen, t);
  drawPlaces(pen, t);
  drawSigns(pen, t);
}

// ---------- the mouse ----------
/** Brings the place under the mouse to the free middle of the screen. */
function goTo(e: PointerEvent) {
  const { town: t, view } = game;
  const box = canvas.getBoundingClientRect();
  const sx = ((e.clientX - box.left) / box.width) * WIDTH;
  const sy = ((e.clientY - box.top) / box.height) * HEIGHT;
  const across = (sx - WIDTH / 2) / partOf(t);
  const down = ((sy - EDGE / 2) * 2) / partOf(t);
  const [mx, my] = freeMiddle();
  const scale = view.world.scale.x;
  view.glide = undefined;
  const [x, y] = onLevel0(view, t, across * TILE_X, down * TILE_Y);
  // The small map is flat, but on the large one high ground stands higher.
  const up = inside(t, Math.floor(x), Math.floor(y)) ? surfaceAt(t, x, y) : 0;
  view.world.position.set(
    Math.round(mx - across * TILE_X * scale),
    Math.round(my - (down * TILE_Y - up) * scale),
  );
  mapMoved();
}

export function wireSmallMap() {
  canvas = $('small').querySelector('canvas')!;
  canvas.setAttribute('aria-label', SMALL_MAP);
  canvas.addEventListener('pointerdown', (e) => {
    if (game.smallPointer !== undefined || game.drag) return;
    game.smallPointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    goTo(e);
  });
  canvas.addEventListener('pointermove', (e) => e.pointerId === game.smallPointer && goTo(e));
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(end, (e) => {
      if (e.pointerId === game.smallPointer) game.smallPointer = undefined;
    });
  window.addEventListener('blur', () => {
    game.smallPointer = undefined;
  });
}

// Lines, marks, labels and signs: everything that explains the town and is not part of it.

import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { PIECES } from '../data/beauty';
import { BUILDINGS } from '../data/buildings';
import { ELITE_SIGNS } from '../data/elite';
import { type Size, sidesOf } from '../data/footprint';
import { isGreat } from '../data/greatWorks';
import { COLOURS, IN_HAND_ALPHA } from '../data/look';
import { BUILDABLE } from '../data/terrain';
import { BUILDING_NAMES, CARTS_OVER, GOOD_ICONS, NO_CARTS_OVER, SIGNS } from '../data/text';
import { CART_END } from '../data/text/foodRoad';
import { GROVE } from '../data/vines';
import { isCold } from '../sim/baths';
import { type PieceSite, pieceAt, piecesOf, pieceTiles } from '../sim/beautyLayout';
import { buildSites, layoutOf } from '../sim/buildSites';
import { coastFronts } from '../sim/coastSites';
import { crossingAt, crossingLine, crossingsOf } from '../sim/crossingLine';
import { isWorn } from '../sim/crossingSites';
import { crossingTraffic } from '../sim/crossingTraffic';
import { wetTiles } from '../sim/ditches';
import { houseGoal, liveLevel } from '../sim/elite';
import { firstCause } from '../sim/eliteCause';
import { isWatered, soilOf } from '../sim/fieldLand';
import { fireStage } from '../sim/fire';
import { fishTiles } from '../sim/fishBanks';
import { lowTiles } from '../sim/flood';
import { foodRoad } from '../sim/foodRoad';
import { giantOf, mayGrow, whyNotGrow } from '../sim/giants';
import { restOf, whyNotGiant } from '../sim/greatWorks';
import {
  canPave,
  cliffsOn,
  doorsOf,
  dryPlaces,
  inside,
  pathBetween,
  stepsAround,
  tileAt,
  tilesOf,
  xyOf,
} from '../sim/ground';
import { plantGround } from '../sim/groves';
import { missingNeeds } from '../sim/homes';
import { type Gives, type NearPlace, nearPlaces, type Wanted, wantedOf, worthRing } from '../sim/nearPlaces';
import { rockLeft } from '../sim/pit';
import { hasPits } from '../sim/pitLand';
import { isPoetRoom, poetRoad } from '../sim/poet';
import { homesOn } from '../sim/rounds';
import { ruinsOf } from '../sim/ruins';
import { showPhase } from '../sim/shows';
import { trouble } from '../sim/staff';
import { guide } from '../sim/story';
import { stepKey } from '../sim/story/steps';
import { moreSteps } from '../sim/sundial';
import { theatreOf } from '../sim/theatre';
import type { Town } from '../sim/town';
import type { Bld, Crossing, District, Kind } from '../sim/types';
import { isResting } from '../sim/war/book';
import { lackingGoods } from '../sim/works';
import { ghostOfAqueduct } from './aqueducts';
import { sprite } from './art';
import { drawBeauty, leavesOf } from './beautyMap';
import { footOf, groundCorners, groundNow, iconOf, tallness } from './buildings';
import {
  floorOf,
  groundAt,
  LEVEL,
  middleOf,
  type Point,
  pointUnder,
  project,
  TILE_X,
  TILE_Y,
} from './camera';
import { ghostOf } from './crossings';
import { rampSide, spanOf } from './decks';
import { ghostOfDitch } from './ditchGhost';
import { wallUnder } from './ground';
import { emptyHall } from './halls';
import { findShape, shapeOf, streetAt, surfaceAt } from './height';
import { colourOfBeat } from './people';
import { isStuck, spriteName } from './pictures';
import { drawPlan } from './pieces';
import { askedNow, bestQuality, isFlat, safetySign, showsRounds, wantedBy, wantsQuiet } from './plans';
import { drawSafety } from './safetyMap';
import { buildingsInHand, crossGroups, LARGE_AREA, type Square, squaresOf } from './squares';
import type { Ghost, Hints, Sowing, View } from './view';
import { groupWishes, placeWishes, type Sign, type Wishes } from './wishes';

const LABEL_STYLE = {
  fontFamily: 'Alegreya Sans, Optima, sans-serif',
  fontSize: 15,
  fontWeight: '700',
  fill: COLOURS.light,
} as const;

export interface MarksPicture {
  /** As long as this text is the same, nothing is drawn again. */
  key: string;
  /** The same for the signs and for the labels, which cost more time. */
  signs: string;
  labels: string;
  /** Parts of the plan "Beauty" that stand on hills. */
  hills: Graphics[];
  squares: Map<number, Square>;
  hasFreeSquare: boolean;
  wishes: Wishes;
}
export const newMarksPicture = (): MarksPicture => ({
  key: '',
  signs: '',
  labels: '',
  hills: [],
  squares: new Map(),
  hasFreeSquare: false,
  wishes: { targets: new Map() },
});

interface Label {
  x: number;
  y: number;
  words: string;
  colour: number;
}
/** Draws all marks again, but only if something changed. "stamp" is a text that changes with the town. */
export function drawMarks(v: View, t: Town, stamp: string): boolean {
  fitSigns(v);
  placeWishes(v);
  const isInHand = !!v.proposed || Object.keys(v.hints).some((hint) => hint !== 'over');
  const key = [
    stamp,
    v.turn,
    v.lens,
    // The rims of the squares stay as fine at each zoom. Everything else needs to know only if the map is small.
    isInHand ? v.world.scale.x : v.world.scale.x === 0.5,
    v.hints.over,
    v.coastTool,
    v.siteTool && [v.siteTool, Math.round(v.world.x / 40), Math.round(v.world.y / 20), v.world.scale.x],
    JSON.stringify([v.chosen, v.asked, v.proposed, v.growing]),
  ].join('|');
  if (key === v.marks.key) return false;
  v.marks.key = key;
  const { lines, top, ghost } = v.layers;
  lines.clear();
  top.clear();
  for (const hill of v.marks.hills.splice(0)) hill.destroy();
  for (const old of ghost.removeChildren()) old.destroy({ children: true });

  const labels: Label[] = [];
  // The first street begins at the gate. After that everybody knows where it is.
  if (!hasStreet(t)) {
    const [x, y] = middleOf(v, t, t.map.start[1]);
    labels.push({ x, y: y - 102, words: SIGNS.gate, colour: COLOURS.ink });
  }
  for (const district of v.quarters) labels.push(drawQuarter(v, t, district));
  const book = t.state.story ?? t.state.freePlay;
  if (book && !book.seen.includes(stepKey('street')) && guide(t)?.id === 'street') {
    const house = t.state.blds.find((b) => b.kind === 'family');
    if (house) {
      const [x, y] = footOf(v, t, house);
      labels.push({
        x,
        y: y - (v.buildings.get(house.id)?.high ?? tallness(v, t, house)) - 21,
        words: BUILDING_NAMES.family,
        colour: COLOURS.ink,
      });
    }
  }
  drawHintsBelow(v, t);
  if (v.lens === 'beauty')
    v.marks.hills = drawBeauty(v, t, lines, (g, ...tile) => markTile(v, g, t, ...tile));
  drawRounds(v, t, labels);
  v.nearPlaces = [];
  if (v.siteTool) drawSites(v, t, v.siteTool, labels);
  if (v.coastTool) drawCoast(v, t, v.coastTool);
  if (v.siteTool === 'landing') drawFishGrounds(v, t);
  drawHintsAbove(v, t);
  drawSquares(v, t);
  drawSprings(v, t, labels);
  drawGains(v, t, labels);
  drawFaces(v, t);
  drawChosen(v, t, labels);
  if (v.lens === 'errands') drawErrandReach(v, t);
  if (v.lens === 'busy') drawCartsOver(v, t, labels);
  if (v.lens === 'safety')
    drawSafety(v, t, (beat, lane) => drawRoute(v, t, beat.tiles, { colour: COLOURS.reach, width: 5, lane }));
  showLabels(v, labels);
  showSigns(v, groupWishes(v, t, findSigns(v, t)));
  return true;
}

/** The player has drawn a street. */
const hasStreet = (t: Town) => t.state.roads.some((road, tile) => road && !t.map.start.includes(tile));

// ---------- what the tool in the hand shows ----------
function drawHintsBelow(v: View, t: Town) {
  if (v.hints.ghost || v.hints.ghosts?.length || v.hints.sowing || v.lens === 'safety') drawLowGround(v, t);
  if (v.hints.reach) drawTowerReach(v, t, t.map.tower);
  if (v.hints.tower) drawNewReach(v, t, v.hints.tower);
  const near = [...(v.hints.near ?? [])].filter(([, steps]) => steps >= 0);
  markBand(
    v,
    t,
    near.map(([tile]) => tile),
  );
  // Also while the panel of a ditch is open: that is the land that it is for.
  const isOpen = v.chosen.ditch !== undefined;
  drawWet(v, t, v.hints.wet ?? (isOpen ? [...wetTiles(t)] : []));
  if (v.hints.ditch) drawNewDitch(v, t, v.hints.ditch);
  markBand(v, t, v.hints.loud ?? []);
  if (v.hints.sowing) drawSowing(v, t, v.hints.sowing);
}

/** The land of the farmhouses, with a soft edge that is brighter around the house at work. */
function drawSowing(v: View, t: Town, { reach, others, free, plant }: Sowing) {
  const { lines } = v.layers;
  for (const [tiles, power] of [
    [others, 0.5],
    [reach, 1],
  ] as const) {
    const edges = edgesOf(v, t, new Set(tiles));
    for (const [width, alpha] of SOFT_EDGE) {
      for (const [from, to] of edges) lines.moveTo(...from).lineTo(...to);
      lines.stroke({ width, color: COLOURS.white, alpha: alpha * power, cap: 'round', join: 'round' });
    }
  }
  const isGood = (tile: number) =>
    plant ? plantGround(t, tile) === GROVE.soil.hill : soilOf(t, tile) === 'good';
  for (const tile of free) drawSprout(v, t, tile, isGood(tile));
}
/** Lines over each other, from wide and faint to narrow. */
const SOFT_EDGE = [
  [22, 0.07],
  [13, 0.1],
  [6, 0.16],
  [2, 0.6],
] as const;
/** Water in the ground, the same sign for each tool. */
function drawDrop(v: View, t: Town, tile: number) {
  const [x, y] = middleOf(v, t, tile);
  v.layers.lines
    .ellipse(x, y + 9, 8, 3.5)
    .fill({ color: COLOURS.waterReach, alpha: 0.95 })
    .stroke({ width: 1, color: COLOURS.ink, alpha: 0.4 });
}
/** The land says by itself how good it is: three tall sprouts on good soil, two small ones on grass, and a drop on wet
 * land. From far away they are a large and a small dot. */
function drawSprout(v: View, t: Town, tile: number, isGood: boolean) {
  const { lines } = v.layers;
  const [x, y] = middleOf(v, t, tile);
  if (isWatered(t, tile)) drawDrop(v, t, tile);
  if (v.world.scale.x <= 0.5) {
    lines
      .ellipse(x, y, isGood ? 8 : 4, isGood ? 5 : 2.5)
      .fill({ color: COLOURS.sprout, alpha: 0.95 })
      .stroke({ width: 1.5, color: COLOURS.ink, alpha: 0.45 });
    return;
  }
  const blades = isGood
    ? [
        [-8, 13],
        [1, 17],
        [8, 13],
      ]
    : [
        [-4, 8],
        [4, 8],
      ];
  for (const [width, color, alpha] of [
    [4.4, COLOURS.ink, 0.45],
    [2.4, COLOURS.sprout, 1],
  ] as const) {
    for (const [bend, high] of blades)
      lines
        .moveTo(x + Math.sign(bend) * 2, y + 5)
        .quadraticCurveTo(x + bend * 0.4, y + 5 - high * 0.6, x + bend, y + 5 - high);
    lines.stroke({ width, color, alpha, cap: 'round' });
  }
}

function drawHintsAbove(v: View, t: Town) {
  const { hints } = v;
  const { top } = v.layers;
  // Below everything, so that it never covers a tick.
  if (hints.rock) drawRock(v, t, hints.rock);
  if (hints.better) drawGround(v, t, hints.better);
  for (const way of hints.ways ?? []) drawWayRound(v, t, way);
  if (v.wayIn) drawRoute(v, t, v.wayIn, { colour: COLOURS.bad, width: 6, lane: 0, dashed: true, open: true });
  if (hints.round) {
    const colour = hints.roundBad ? COLOURS.ink : COLOURS.good;
    drawRoute(v, t, hints.round, { colour, width: 7, lane: 0, dashed: hints.roundBad });
  }
  for (const [i, round] of (hints.rounds ?? []).entries())
    drawRoute(v, t, round, { colour: COLOURS.good, width: 7, lane: i });
  if (hints.remove !== undefined && hints.remove >= 0) {
    const b = t.bld(t.buildingAt[hints.remove]);
    const p = pieceAt(t, hints.remove);
    const line = b ? undefined : crossingAt(t, hints.remove)?.crossing;
    if (line) outlineCrossing(v, t, line, COLOURS.bad);
    for (const tile of b ? tilesOf(t, b) : line ? [] : p ? pieceTiles(t, p) : [hints.remove])
      markTile(v, top, t, tile, COLOURS.bad, 0.55);
  }
  const served = new Set(hints.marks);
  const chosenBeat = t.state.beats.find((b) => b.id === v.chosen.beat);
  for (const id of homesOn(t, chosenBeat?.tiles ?? [])) served.add(id);
  for (const id of served) drawTick(v, t, id);
  for (const id of hints.loses ?? []) drawTick(v, t, id, true);
  for (const id of hints.spares ?? []) drawSpare(v, t, id);
  for (const id of hints.hears ?? []) drawHears(v, t, id);
  if (hints.ghost) drawGhost(v, t, hints.ghost);
  for (const ghost of hints.ghosts ?? []) drawGhost(v, t, ghost);
  for (const walk of hints.walks ?? [])
    drawRoute(v, t, walk, { colour: COLOURS.good, width: 5, lane: 0, dashed: true });
  if (hints.ghost?.kind !== 'aqueduct' && !hints.footprint)
    for (const tile of hints.closes ?? []) markTile(v, top, t, tile, COLOURS.bad, 0.55);
  if (hints.crossing) drawCrossingGhost(v, t, hints.crossing);
  if (hints.design) drawDesign(v, t, hints.design);
  for (const site of hints.lacks ?? []) drawLack(v, t, site);
  const wall = piecesOf(t).find(({ id }) => id === hints.wall);
  if (wall) markPiece(v, top, t, wall, COLOURS.bad, 0.55);
}

/** A garden or a line in the hand, with its own pictures on the ground that it takes. */
function drawDesign(v: View, t: Town, design: NonNullable<View['hints']['design']>) {
  const { pieces, bad } = design;
  const { ghost } = v.layers;
  const first = ghost.children.length;
  drawPlan(v, t, design, bad);
  for (let i = first; i < ghost.children.length; i++) ghost.children[i].alpha = IN_HAND_ALPHA;
  drawWallEnds(v, t, pieces, bad);
}
/** A dot where a new wall begins and where it ends, also at the entrance of a courtyard. */
function drawWallEnds(v: View, t: Town, pieces: PieceSite[], isBad: boolean) {
  const ends = new Map<string, { at: Point; count: number }>();
  for (const p of pieces) {
    if (p.across === undefined) continue;
    for (const at of endsOfWall(v, t, p)) {
      const key = at.map(Math.round).join();
      ends.set(key, { at, count: (ends.get(key)?.count ?? 0) + 1 });
    }
  }
  // Before the posts, which would hide them.
  const dots = v.layers.ghost.addChild(new Graphics());
  for (const { at, count } of ends.values())
    if (count === 1)
      dots
        .circle(...at, 6)
        .fill(isBad ? COLOURS.bad : COLOURS.good)
        .stroke({ width: 2.5, color: COLOURS.white });
}
/** The two corners between which a wall stands. */
function endsOfWall(v: View, t: Town, { tile, across }: PieceSite): [Point, Point] {
  const [x, y] = xyOf(t, tile);
  const isAlongX = across !== tile + 1;
  const up = Math.max(t.map.height[tile], t.map.height[across!]) * LEVEL;
  return [
    isAlongX ? project(v, t, x, y + 1, up) : project(v, t, x + 1, y, up),
    project(v, t, x + 1, y + 1, up),
  ];
}
/** The tiles of a piece, or the line of a wall between two tiles. */
function markPiece(v: View, g: Graphics, t: Town, p: PieceSite, color: number, alpha: number) {
  if (p.across === undefined) {
    for (const tile of pieceTiles(t, p)) markTile(v, g, t, tile, color, alpha);
    return;
  }
  const [from, to] = endsOfWall(v, t, p);
  g.moveTo(...from)
    .lineTo(...to)
    .stroke({ width: 9, color, alpha: Math.min(1, alpha * 1.6), cap: 'round' });
}

/** A place where the player could go over: white, because everything else here is blue or green. */
function drawGround(v: View, t: Town, tiles: number[]) {
  const { top } = v.layers;
  for (const tile of tiles) markTile(v, top, t, tile, COLOURS.white, 0.4);
  for (const [from, to] of edgesOf(v, t, new Set(tiles))) top.moveTo(...from).lineTo(...to);
  top.stroke({ width: 3, color: COLOURS.white, cap: 'round' });
}

/** Dots on each tile of a way, and how large they are on the screen. The dark ring keeps them in sight on snow. */
const DOTS = { each: 4, ring: 3, size: 1.9 };
/** A way that the street could take instead. It is only said and not built, so it has no ground of its own. */
function drawWayRound(v: View, t: Town, way: number[]) {
  const { top } = v.layers;
  const dots: Point[] = [];
  for (let i = 0; i + 1 < way.length; i++) {
    const [[ax, ay], [bx, by]] = [xyOf(t, way[i]), xyOf(t, way[i + 1])];
    for (let n = 0; n < DOTS.each; n++) {
      const part = (n + 0.5) / DOTS.each;
      const [x, y] = [ax + 0.5 + (bx - ax) * part, ay + 0.5 + (by - ay) * part];
      dots.push(project(v, t, x, y, surfaceAt(t, x, y)));
    }
  }
  for (const [size, color, alpha] of [
    [DOTS.ring, COLOURS.ink, 0.45],
    [DOTS.size, COLOURS.light, 1],
  ]) {
    for (const [x, y] of dots) top.circle(x, y, size / v.world.scale.x);
    top.fill({ color, alpha });
  }
}

/** Stone in the land. What the yard reaches glows, with a line round it, below everything that stands there. */
function drawRock(v: View, t: Town, { near, far }: NonNullable<Hints['rock']>) {
  const { lines } = v.layers;
  for (const tile of far) markTile(v, lines, t, tile, COLOURS.dust, 0.35);
  for (const tile of near) markTile(v, lines, t, tile, COLOURS.dust, 0.6);
  // The same as in markBand().
  if (!near.length) return;
  for (const [from, to] of edgesOf(v, t, new Set(near))) lines.moveTo(...from).lineTo(...to);
  lines.stroke({ width: 3, color: COLOURS.white, cap: 'round' });
}

/** Good water for the large building in the hand: a pale band along the coast, and on each tile a long flat wave, so that nobody has to
 * tell it by its colour. Two short waves looked like gulls. */
function drawCoast(v: View, t: Town, kind: Kind) {
  const { lines } = v.layers;
  const tiles = new Set(coastFronts(t, kind).flat());
  for (const tile of tiles) markTile(v, lines, t, tile, COLOURS.white, 0.22);
  for (const tile of tiles) {
    const [x, y] = middleOf(v, t, tile);
    lines
      .moveTo(x - 20, y + 1)
      .quadraticCurveTo(x - 10, y - 5, x, y + 1)
      .quadraticCurveTo(x + 10, y + 7, x + 20, y + 1);
  }
  if (tiles.size) lines.stroke({ width: 2, color: COLOURS.white, alpha: 0.85, cap: 'round' });
}
/** One line round each place with fish, for the landing in the hand. The pale water lies below the fish: see scenery.ts. */
function drawFishGrounds(v: View, t: Town) {
  const { lines } = v.layers;
  for (const [from, to] of edgesOf(v, t, new Set(fishTiles(t)))) lines.moveTo(...from).lineTo(...to);
  lines.stroke({ width: 2, color: COLOURS.white, alpha: 0.8, cap: 'round' });
}

/** The whole bridge as it will stand, a little clear, so that the water below it stays in sight. */
function drawCrossingGhost(v: View, t: Town, plan: NonNullable<Hints['crossing']>) {
  const picture = ghostOf(v, t, plan);
  if (!picture) return;
  picture.alpha = IN_HAND_ALPHA;
  if (plan.bad) picture.tint = COLOURS.badTint;
  v.layers.ghost.addChild(picture);
}

/** One fill below the picture and one fine rim above it. Batch by colour, even for a whole field. */
/** The player looks at what his panel says of a giant, or its ground is why it cannot grow: then the map shows that ground. */
function growingNow(v: View, t: Town): Bld | undefined {
  const b = v.chosen.bld === undefined ? undefined : t.bld(v.chosen.bld);
  if (!b || !giantOf(b.kind) || !mayGrow(t, b)) return undefined;
  const why = v.growing !== b.id && whyNotGrow(t, b);
  return why === false || (why && why === whyNotGiant(t, b)) ? b : undefined;
}
function drawSquares(v: View, t: Town) {
  const { top, ghost } = v.layers;
  const isEmpty = !Object.keys(v.hints).some((hint) => hint !== 'over');
  const grows = isEmpty ? growingNow(v, t) : undefined;
  const hints = grows ? { ...v.hints, grows } : v.hints;
  const proposed = v.lens === 'busy' && v.proposed?.bld === v.chosen.bld ? v.proposed?.tiles : undefined;
  const streets = hints.streets ?? proposed;
  const squares = squaresOf(t, streets === hints.streets ? hints : { ...hints, streets });
  v.marks.squares = squares;
  v.marks.hasFreeSquare = false;
  if (!squares.size) return;
  const roads = streets ?? hints.design?.roads ?? [];
  // Only a new slope needs a survey of the whole town.
  let shape = shapeOf(t);
  if (roads.some((tile) => shape.isUneven[tile] && canPave(t, tile))) {
    const planned = Uint8Array.from(t.state.roads);
    for (const tile of roads) if (canPave(t, tile)) planned[tile] = 1;
    shape = findShape(t, planned);
  }
  const rim = ghost.addChild(new Graphics({ label: 'square edges' }));
  const width = 1.4 / v.world.scale.x;
  const buildings = buildingsInHand(t, hints);
  const large = squares.size > LARGE_AREA;
  const centres = new Map<number, Point>();
  const inner: [Point, Point][] = [];
  // The top layer lies below the pictures. Only the perimeter and warning signs go above them.
  for (const state of ['free', 'part', 'blocked'] as const) {
    const edge = state === 'free' ? COLOURS.buildEdge : COLOURS.blockedEdge;
    const color = state === 'free' ? COLOURS.build : state === 'part' ? edge : COLOURS.blocked;
    let any = false;
    let outline = false;
    for (const [tile, shown] of squares) {
      if (shown !== state) continue;
      const owner = buildings.get(tile);
      const joined = large || owner || hints.design || hints.footprint;
      const corners = cornersOf(v, t, tile, joined ? 1 : 0.94, shape, true);
      top.poly(corners.flat());
      any = true;
      if (state === 'blocked')
        centres.set(tile, [(corners[0][0] + corners[2][0]) / 2, (corners[0][1] + corners[2][1]) / 2]);
      if (!joined) {
        rim.poly(corners.flat());
        outline = true;
        continue;
      }
      const [x, y] = xyOf(t, tile);
      for (const [i, [dx, dy]] of CORNER_SIDES.entries()) {
        const other = tileAt(t, x + dx, y + dy);
        const next = inside(t, x + dx, y + dy) && squares.has(other);
        const a = corners[i],
          b = corners[(i + 1) % 4];
        if (next && owner && buildings.get(other) === owner) continue;
        if (next && squares.get(other) === state) {
          if (tile > other) continue;
          if (!owner && !buildings.has(other)) {
            inner.push([a, b]);
            continue;
          }
        } else if (next && state !== 'blocked') continue;
        rim.moveTo(...a).lineTo(...b);
        outline = true;
      }
    }
    if (!any) continue;
    if (state === 'free') v.marks.hasFreeSquare = true;
    top.fill({ color, alpha: state === 'part' ? 0.13 : 0.32 });
    if (outline) rim.stroke({ color: edge, width, alpha: state === 'part' ? 0.64 : 0.95 });
  }
  if (inner.length) {
    for (const [a, b] of inner) top.moveTo(...a).lineTo(...b);
    top.stroke({ color: COLOURS.light, width: 1 / v.world.scale.x, alpha: large ? 0.2 : 0.55 });
  }
  const crosses: Point[] = crossGroups(t, hints, squares).map((group) => {
    let x = 0,
      y = 0;
    for (const tile of group) {
      const centre = centres.get(tile)!;
      x += centre[0];
      y += centre[1];
    }
    return [x / group.length, y / group.length];
  });
  // A break between two otherwise usable streets belongs on the join.
  if (roads.length && !hints.crossing)
    for (const i of cliffsOn(t, roads)) {
      if (squares.get(roads[i - 1]) !== 'free' || squares.get(roads[i]) !== 'free') continue;
      const [ax, ay] = middleOf(v, t, roads[i - 1]);
      const [bx, by] = middleOf(v, t, roads[i]);
      crosses.push([(ax + bx) / 2, (ay + by) / 2]);
    }
  // Light and dark strokes keep the cross legible over a roof, water and snow.
  if (crosses.length)
    for (const [color, weight] of [
      [COLOURS.ink, 2.8],
      [COLOURS.light, 1.3],
    ]) {
      for (const [x, y] of crosses)
        rim
          .moveTo(x - 5, y - 5)
          .lineTo(x + 5, y + 5)
          .moveTo(x + 5, y - 5)
          .lineTo(x - 5, y + 5);
      rim.stroke({ color, width: weight / v.world.scale.x });
    }
  if (roads.length) drawStreetArrows(v, t, roads, shape);
}

/** The direction of a climb. */
function drawStreetArrows(v: View, t: Town, tiles: number[], shape: ReturnType<typeof shapeOf>) {
  const { top } = v.layers;
  /** A point of a tile in the picture. u and w go from -0.5 to 0.5. */
  const at = (tile: number, u: number, w: number, lift = 0): Point => {
    const [x, y] = xyOf(t, tile);
    const up = streetAt(shape, tile, u, w);
    return project(v, t, x + 0.5 + u, y + 0.5 + w, up * LEVEL + lift);
  };
  for (const tile of tiles) {
    if (!shape.climbs[tile] || t.state.roads[tile] || v.marks.squares.get(tile) !== 'free') continue;
    const slope = (a: Point, b: Point) => streetAt(shape, tile, ...a) - streetAt(shape, tile, ...b);
    const [alongX, alongY] = [slope([0.4, 0], [-0.4, 0]), slope([0, 0.4], [0, -0.4])];
    const isX = Math.abs(alongX) > Math.abs(alongY);
    const way = Math.sign(isX ? alongX : alongY);
    if (!way) continue;
    const place = (far: number, aside: number) => (isX ? at(tile, far, aside) : at(tile, aside, far));
    for (const far of [-0.2, 0.14])
      top
        .moveTo(...place(far * way, -0.22))
        .lineTo(...place((far + 0.16) * way, 0))
        .lineTo(...place(far * way, 0.22));
    top.stroke({
      width: 1.4 / v.world.scale.x,
      color: COLOURS.ink,
      alpha: 0.75,
      join: 'round',
      cap: 'round',
    });
  }
}

/** The ground of a district, and its name in the middle of it, above the roofs. */
function drawQuarter(v: View, t: Town, { name, tiles }: District): Label {
  drawGround(v, t, tiles);
  const middles = tiles.map((tile) => middleOf(v, t, tile));
  const [xs, ys] = [middles.map(([x]) => x), middles.map(([, y]) => y)];
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2 - 60,
    words: name,
    colour: COLOURS.ink,
  };
}
/** Land that ditch water reaches: a drop on each tile, and a line where it ends. */
function drawWet(v: View, t: Town, tiles: number[]) {
  const { lines } = v.layers;
  for (const [from, to] of edgesOf(v, t, new Set(tiles))) lines.moveTo(...from).lineTo(...to);
  lines.stroke({ width: 2, color: COLOURS.waterReach, alpha: 0.9, cap: 'round' });
  for (const tile of tiles) drawDrop(v, t, tile);
}
/** Land that the river can reach: a line around it, and a small wave on each second tile, so that no colour has to say it. */
function drawLowGround(v: View, t: Town) {
  const { lines } = v.layers;
  const low = lowTiles(t);
  if (!low.size) return;
  for (const [from, to] of edgesOf(v, t, low)) lines.moveTo(...from).lineTo(...to);
  lines.stroke({ width: 2, color: COLOURS.reach, alpha: 0.65, cap: 'round' });
  for (const tile of low) {
    if (((tile % t.map.size) + Math.floor(tile / t.map.size)) % 2 || t.buildingAt[tile]) continue;
    const [x, y] = middleOf(v, t, tile);
    lines
      .moveTo(x - 9, y)
      .lineTo(x - 5, y - 3)
      .lineTo(x, y)
      .lineTo(x + 5, y - 3)
      .lineTo(x + 9, y);
  }
  lines.stroke({ width: 1.5, color: COLOURS.reach, alpha: 0.7 });
}
/** The ditch itself, half clear, on the land that it waters. A marsh that dries has the colour of dry ground, and short lines
 * over it, so that the colour alone does not say it. */
function drawNewDitch(v: View, t: Town, { line, wet, marsh }: NonNullable<Hints['ditch']>) {
  const { lines } = v.layers;
  const dries = new Set(marsh);
  drawWet(
    v,
    t,
    wet.filter((tile) => !dries.has(tile)),
  );
  for (const tile of marsh) {
    markTile(v, lines, t, tile, COLOURS.newStreet, 0.5);
    const [x, y] = middleOf(v, t, tile);
    lines.moveTo(x - 9, y + 4).lineTo(x + 9, y - 4);
  }
  lines.stroke({ width: 2, color: COLOURS.cartStreet, alpha: 0.8 });
  v.layers.ghost.addChild(ghostOfDitch(v, t, line));
}
/** What each field would gain, above it. */
function drawGains(v: View, t: Town, labels: Label[]) {
  for (const { id, words } of v.hints.gains ?? []) {
    const b = t.bld(id);
    if (!b) continue;
    const [wide, deep] = sidesOf(b);
    const [x, y] = project(v, t, b.x + wide / 2, b.y + deep / 2, floorOf(t, b) + tallness(v, t, b) + 18);
    labels.push({ x, y, words, colour: COLOURS.good });
  }
}

/** The circle in which the water tower gives water. */
function drawTowerReach(v: View, t: Town, tower: { x: number; y: number }) {
  const { waterReach } = t.map;
  const points: number[] = [];
  for (let i = 0; i < 72; i++) {
    const angle = (i / 36) * Math.PI;
    const x = tower.x + Math.cos(angle) * waterReach;
    const y = tower.y + Math.sin(angle) * waterReach;
    points.push(...project(v, t, x, y));
  }
  v.layers.lines
    .poly(points)
    .fill({ color: COLOURS.waterReach, alpha: 0.1 })
    .stroke({ width: 2, color: COLOURS.reach });
}

/** The land around a new tower. What lies too high for its water is crossed out with short lines. */
function drawNewReach(v: View, t: Town, { x, y, level }: NonNullable<Hints['tower']>) {
  drawTowerReach(v, t, { x, y });
  const { waterReach, size, height, terrain } = t.map;
  const { lines } = v.layers;
  for (let b = Math.max(0, y - waterReach); b <= Math.min(size - 1, y + waterReach); b++)
    for (let a = Math.max(0, x - waterReach); a <= Math.min(size - 1, x + waterReach); a++) {
      const tile = b * size + a;
      if (height[tile] <= level || (a - x) ** 2 + (b - y) ** 2 > waterReach ** 2) continue;
      if (!BUILDABLE.includes(terrain[tile])) continue;
      const [px, py] = middleOf(v, t, tile);
      lines.moveTo(px - 9, py + 4).lineTo(px + 9, py - 4);
    }
  lines.stroke({ width: 2, color: COLOURS.bad, alpha: 0.6 });
}
/** Each spring has a ring and its name, so that the player finds it from far. */
function drawSprings(v: View, t: Town, labels: Label[]) {
  for (const { tile, name, isChosen } of v.hints.springs ?? []) {
    const [x, y] = middleOf(v, t, tile);
    v.layers.top
      .ellipse(x, y, 30, 15)
      .stroke({ width: 6, color: COLOURS.white })
      .ellipse(x, y, 30, 15)
      .stroke({ width: 3, color: COLOURS.reach });
    labels.push({ x, y: y - 40, words: name, colour: isChosen ? COLOURS.reach : COLOURS.ink });
  }
}

interface OnScreen {
  tile: number;
  x: number;
  y: number;
  far: number;
}
/** The woods that the player sees last, and how far the look at a changed town has come. */
interface Woods {
  town: Town;
  key: string;
  step: number;
  near: NearPlace[];
  rings: { tile: number; units: number }[];
}
const woodsOf = new WeakMap<View, Woods>();
/** So many places are looked at closely in one frame. */
const LOOKS = 3;
/** The best woods for a forester. To look at all of them takes longer than one frame has, so a changed town takes some frames. Until then
 * the rings stay where they were, and while only the map moves nothing is counted twice. */
function drawWoods(v: View, t: Town, wanted: Wanted, labels: Label[], onScreen: (tile: number) => OnScreen) {
  const key = layoutOf(t);
  const last = woodsOf.get(v);
  const old = last?.town === t ? last : undefined;
  const now: Woods =
    old?.key === key ? old : { town: t, key, step: 0, near: old?.near ?? [], rings: old?.rings ?? [] };
  woodsOf.set(v, now);
  const known = wanted.gives!;
  let looks = now.step < 2 ? 0 : LOOKS;
  let isWhole = true;
  const gives: Gives = {
    ...known,
    units: (x, y) => {
      if (known.isKnown(x, y) || looks-- > 0) return known.units(x, y);
      isWhole = false;
      return 0;
    },
  };
  const isSeen = ({ far }: OnScreen) => far < 0.24;
  const find = () => {
    const near = nearPlaces(t, middleTile(v, t), { ...wanted, gives });
    if (!isWhole) return;
    const shown = near.map((one) => ({ ...one, ...onScreen(one.tile) }));
    // He compares only with what he sees.
    const best = Math.max(0, ...shown.filter(isSeen).map(({ units = 0 }) => units));
    const places = new Map(
      buildSites(t, 'forester')
        .map(onScreen)
        .filter(isSeen)
        .map((one) => [one.tile, one]),
    );
    const apart = (tile: number, chosen: number[]) => {
      const { x, y } = places.get(tile)!;
      return [...chosen.map((one) => places.get(one)!), ...shown].every(
        (one) => Math.hypot(one.x - x, (one.y - y) * 2) > RING * 6,
      );
    };
    const rings = worthRing(t, gives, [...places.keys()], best, apart);
    if (isWhole) Object.assign(now, { near, rings });
  };
  if (now.step === 0) {
    buildSites(t, 'forester');
    isWhole = false;
  } else find();
  now.step++;
  // The next frame goes on.
  if (!isWhole) v.marks.key = '';
  v.nearPlaces = now.near;
  drawStreetsTo(v, t, now.near, labels);
  for (const { tile, units } of now.rings) {
    const [x, y] = middleOf(v, t, tile);
    drawRing(v, x, y, 0.95);
    labels.push({ x, y: y - 34, words: SIGNS.wood(units), colour: COLOURS.ink });
  }
}
// The ring is on the first tile of the footprint. A click there picks that exact site.
function drawSites(v: View, t: Town, kind: Kind, labels: Label[]) {
  const { width, height } = v.app.screen;
  const { world } = v;
  const placeOnScreen = (tile: number) => {
    const [x, y] = middleOf(v, t, tile);
    const dx = (world.x + x * world.scale.x) / width - 0.5;
    const dy = (world.y + y * world.scale.y) / height - 0.5;
    return { tile, x, y, far: dx * dx + dy * dy };
  };
  const wanted = wantedOf(t, kind);
  // The best wood goes first, also where a poorer one stands beside the street already.
  if (wanted.gives) return drawWoods(v, t, wanted, labels, placeOnScreen);
  const near = buildSites(t, kind)
    .map(placeOnScreen)
    .filter(({ far }) => far < 0.24)
    .sort((a, b) => a.far - b.far);
  drawNearPlaces(
    v,
    t,
    wanted,
    labels,
    near.map(({ tile }) => tile),
  );
  // Beside a street every tile is good. Rings that touch would say no more than one.
  const rings: typeof near = [];
  for (const one of near) {
    if (rings.length === 8) break;
    if (rings.every(({ x, y }) => Math.hypot(one.x - x, (one.y - y) * 2) > RING * 2.4)) rings.push(one);
  }
  for (const { x, y } of rings) drawRing(v, x, y, 0.95);
}
/** Half of its width. */
const RING = 29;
function drawRing(v: View, x: number, y: number, alpha: number) {
  v.layers.top
    .ellipse(x, y, RING, RING / 2)
    .stroke({ width: 6, color: COLOURS.ink, alpha: alpha * 0.5 })
    .ellipse(x, y, RING, RING / 2)
    .stroke({ width: 3, color: COLOURS.white, alpha });
}
/** So many tiles does the map move before the nearest places are looked for again. */
const LOOKS_AGAIN = 6;
/** Pale rings where only a street is missing, with a dot on each tile of that street, and its price. */
function drawNearPlaces(v: View, t: Town, wanted: Wanted, labels: Label[], taken: number[]) {
  v.nearPlaces = nearPlaces(t, middleTile(v, t), wanted, taken);
  drawStreetsTo(v, t, v.nearPlaces, labels);
}
/** The tile in the middle of the picture, in steps: a small move asks for nothing new. */
function middleTile(v: View, t: Town) {
  const { width, height } = v.app.screen;
  const { x, y } = pointUnder(v, t, width / 2, height / 2);
  const [atX, atY] = [x, y].map((n) =>
    Math.max(0, Math.min(t.map.size - 1, Math.round(n / LOOKS_AGAIN) * LOOKS_AGAIN)),
  );
  return tileAt(t, atX, atY);
}
function drawStreetsTo(v: View, t: Town, places: NearPlace[], labels: Label[]) {
  const { top } = v.layers;
  // Two streets that begin together have their dots once.
  for (const tile of new Set(places.flatMap(({ street }) => street)))
    top
      .circle(...middleOf(v, t, tile), 5)
      .fill({ color: COLOURS.white, alpha: 0.75 })
      .stroke({ width: 1.5, color: COLOURS.ink, alpha: 0.5 });
  for (const { tile, coins, units } of places) {
    const [ringX, ringY] = middleOf(v, t, tile);
    drawRing(v, ringX, ringY, 0.55);
    labels.push({
      x: ringX,
      y: ringY - 34,
      words: [units && SIGNS.wood(units), SIGNS.street(coins)].filter(Boolean).join('. '),
      colour: COLOURS.ink,
    });
  }
}

/** A ring round each rock that can be cut, as round a spring. */
function drawFaces(v: View, t: Town) {
  // Where stone lies in the land its own shape shows, and a ring would say less.
  if (v.hints.rock) return;
  for (const tile of v.hints.faces ?? []) {
    const [x, y] = middleOf(v, t, tile);
    v.layers.top
      .ellipse(x, y, 44, 22)
      .stroke({ width: 8, color: COLOURS.ink, alpha: 0.55 })
      .ellipse(x, y, 44, 22)
      .stroke({ width: 4, color: COLOURS.white });
  }
}

/** A green tick above a home that this service or place would reach. */
function drawTick(v: View, t: Town, id: number, isLoss = false) {
  const b = t.bld(id);
  if (!b) return;
  const [wide, deep] = sidesOf(b);
  const [x, y] = project(v, t, b.x + wide / 2, b.y + deep / 2, floorOf(t, b) + tallness(v, t, b) + 14);
  const { top } = v.layers;
  top.circle(x, y, 11).fill(isLoss ? COLOURS.bad : COLOURS.good);
  if (isLoss)
    top
      .moveTo(x - 4, y - 4)
      .lineTo(x + 4, y + 4)
      .moveTo(x + 4, y - 4)
      .lineTo(x - 4, y + 4);
  else
    top
      .moveTo(x - 5, y)
      .lineTo(x - 1, y + 4)
      .lineTo(x + 5, y - 5);
  top.stroke({ width: 3, color: COLOURS.white });
}

/** A sign above a home that would stand there and miss something. It lies over the pictures of the block. */
function drawLack(v: View, t: Town, { kind, x, y }: { kind: Kind; x: number; y: number }) {
  const half = BUILDINGS[kind].size / 2;
  const [px, py] = project(v, t, x + half, y + half, groundAt(t, x, y) + 62);
  v.layers.ghost
    .addChild(new Graphics())
    .circle(px, py, 11)
    .fill(COLOURS.bad)
    .moveTo(px, py - 5)
    .lineTo(px, py + 1)
    .stroke({ width: 3, color: COLOURS.white, cap: 'round' })
    .circle(px, py + 5, 1.8)
    .fill(COLOURS.white);
}

/** Much quieter than a tick: it is good to know, and no harm. */
function drawHears(v: View, t: Town, id: number) {
  const b = t.bld(id);
  if (!b) return;
  const [wide, deep] = sidesOf(b);
  const [x, y] = project(v, t, b.x + wide / 2, b.y + deep / 2, floorOf(t, b) + tallness(v, t, b) + 8);
  v.layers.top
    .circle(x, y, 5)
    .fill({ color: COLOURS.signPaper, alpha: 0.95 })
    .stroke({ width: 1.5, color: COLOURS.sign, alpha: 0.7 });
}

/** A minus above a shop that a new hall makes needless. */
function drawSpare(v: View, t: Town, id: number) {
  const b = t.bld(id);
  if (!b) return;
  const [wide, deep] = sidesOf(b);
  const [x, y] = project(v, t, b.x + wide / 2, b.y + deep / 2, floorOf(t, b) + tallness(v, t, b) + 14);
  v.layers.top
    .circle(x, y, 11)
    .fill(COLOURS.ink)
    .moveTo(x - 5, y)
    .lineTo(x + 5, y)
    .stroke({ width: 3, color: COLOURS.white });
}

/** Only the picture. The ground and the crosses come from drawSquares. */
function drawGhost(v: View, t: Town, ghost: Ghost) {
  const { line } = v.hints;
  if (ghost.kind === 'aqueduct' && line) {
    // The whole way of the water, before anybody pays.
    const whole = ghostOfAqueduct(v, t, { line, x: ghost.x, y: ghost.y });
    whole.alpha = IN_HAND_ALPHA;
    v.layers.ghost.addChild(whole);
    return;
  }
  const [wide, deep] = sidesOf(ghost);
  const fits = inside(t, ghost.x, ghost.y) && inside(t, ghost.x + wide - 1, ghost.y + deep - 1);
  const [x, y] = fits
    ? footOf(v, t, ghost)
    : project(v, t, ghost.x + wide / 2, ghost.y + deep / 2, groundAt(t, ghost.x, ghost.y));
  const wall = ghost.bad ? undefined : wallUnder(v, t, ghost);
  if (wall) v.layers.ghost.addChild(wall).alpha = IN_HAND_ALPHA;
  const name = spriteName(v, t, {
    kind: ghost.kind,
    x: ghost.x,
    y: ghost.y,
    front: ghost.front,
    live: true,
  });
  const picture = emptyHall(name) ?? sprite(name);
  picture.position.set(x, y);
  picture.alpha = IN_HAND_ALPHA;
  v.layers.ghost.addChild(picture);
  if (ghost.bad) picture.tint = COLOURS.badTint;
}

// ---------- rounds and errands ----------
/** All rounds in the plan of the rounds, else only the chosen one and those that are cut. */
function drawRounds(v: View, t: Town, labels: Label[]) {
  const all = v.lens === 'rounds' || v.drawing;
  t.state.beats.forEach((beat, i) => {
    const isChosen = v.chosen.beat === beat.id;
    if (!showsRounds(v) && !beat.broken) return;
    if (v.chosen.beat !== undefined && !isChosen && !all) return;
    const colour = beat.broken ? COLOURS.ink : colourOfBeat(t, beat.id);
    drawRoute(v, t, beat.tiles, { colour, width: isChosen ? 7 : 4, lane: i % 3, dashed: beat.broken });
    const [x, y] = middleOf(v, t, beat.tiles[Math.floor(beat.tiles.length / 8)]);
    labels.push({ x, y, words: beat.broken ? SIGNS.cut : String(i + 1), colour });
  });
}

function drawChosenPiece(v: View, t: Town, p: PieceSite) {
  const { lines } = v.layers;
  if (p.across !== undefined) return markPiece(v, lines, t, p, COLOURS.ink, 0.6);
  const { size } = PIECES[p.kind];
  const [x, y] = xyOf(t, p.tile);
  const [px, py] = project(v, t, x + size / 2, y + size / 2, t.map.height[p.tile] * LEVEL);
  const [w, h] = [size * TILE_X * 1.03, size * TILE_Y * 1.03];
  const line = [px, py - h, px + w, py, px, py + h, px - w, py];
  lines.poly(line).stroke({ width: 5, color: COLOURS.white, join: 'round' });
  lines.poly(line).stroke({ width: 2.5, color: COLOURS.ink, join: 'round' });
}
/** An outline round the chosen building, and the ways from it to the places or homes that belong to it. */
function drawChosen(v: View, t: Town, labels: Label[]) {
  const crossing = crossingsOf(t).find(({ id }) => id === v.chosen.crossing);
  if (crossing) outlineCrossing(v, t, crossing, COLOURS.ink);
  const piece = piecesOf(t).find(({ id }) => id === v.chosen.piece);
  if (piece) drawChosenPiece(v, t, piece);
  const b = t.bld(v.chosen.bld);
  const stands = b ?? ruinsOf(t).find(({ id }) => id === (v.chosen.ruin ?? v.chosen.bld));
  if (!stands) return;
  // On the ground, so that the building stands in it. In the plans the blocks have no walls to hide it.
  const layer = isFlat(v) ? v.layers.top : v.layers.lines;
  const line = outline(groundNow(v, stands), footOf(v, t, stands), 1.03);
  layer
    .poly(line)
    .stroke({ width: 5, color: COLOURS.white, join: 'round' })
    .poly(line)
    .stroke({ width: 2.5, color: COLOURS.ink, join: 'round' });
  if (!b) return;
  if (isPoetRoom(t, b)) {
    const { way } = poetRoad(t);
    if (way) drawRoute(v, t, way, { colour: COLOURS.reach, width: 6, lane: 0, open: true });
    return;
  }
  const trip = foodRoad(t, b);
  if (trip) {
    const { way, stop, short } = trip;
    const style = { width: 6, lane: 0, open: true };
    drawRoute(v, t, way.slice(0, stop + 1), { ...style, colour: COLOURS.reach });
    if (short) {
      drawRoute(v, t, way.slice(stop), { ...style, colour: COLOURS.ink, dashed: true });
      const [x, y] = middleOf(v, t, way[stop]);
      labels.push({ x, y: y - 25, words: CART_END, colour: COLOURS.ink });
    }
  }
  // The rock that is left for this yard.
  if (b.kind === 'quarry' && hasPits(t)) drawRock(v, t, { near: [], far: rockLeft(t, b) });
  // In the plan of the carts: the way that its own cart takes.
  if (v.lens === 'busy') {
    markBand(v, t, t.carts.get(b.id) ?? []);
    return;
  }
  const placesOf = (home: Bld) => [home.at.water, home.at.shrine, home.at.baths];
  const others =
    b.kind === 'plot'
      ? placesOf(b).map((id) => t.bld(id))
      : t.state.blds.filter((home) => home.kind === 'plot' && placesOf(home).includes(b.id));
  const ways = others.map((other) => (other && pathBetween(t, doorsOf(t, b), doorsOf(t, other))) ?? []);
  markBand(v, t, ways.flat());
}

/** Four points of the way from land to land: the foot of a ramp, the water, the other bank, the foot. "aside" is the part
 * of the tile across it. */
function wayOver(v: View, t: Town, c: Crossing, aside: number): Point[] {
  const { line, alongX, row, low, high, rises, water } = spanOf(t, c);
  const deck = c.kind === 'ferry' ? water : line.deck;
  const [first, last] = [Math.min(c.from, c.to), Math.max(c.from, c.to)].map((tile) => t.map.height[tile]);
  const at = (q: number, up: number) =>
    project(v, t, ...((alongX ? [q, row + aside] : [row + aside, q]) as Point), up * LEVEL);
  return [
    at(low - Math.max(1, rises[0]), first),
    at(low, deck),
    at(high, deck),
    at(high + Math.max(1, rises[1]), last),
  ];
}
/** A line round the whole of it, as high as it lies there. */
function outlineCrossing(v: View, t: Town, c: Crossing, color: number) {
  const ring = [...wayOver(v, t, c, 0), ...wayOver(v, t, c, 1).reverse()].flat();
  v.layers.top
    .poly(ring)
    .stroke({ width: 5, color: COLOURS.white, join: 'round' })
    .poly(ring)
    .stroke({ width: 2.5, color, join: 'round' });
}

/** Half the width of a cart, as a part of a tile, as on the streets: see tiles.ts. */
const TRACK = 0.17;
/** In the plan of the carts the wheel tracks go on over the decks, and each crossing says how many carts came. */
function drawCartsOver(v: View, t: Town, labels: Label[]) {
  const { top } = v.layers;
  for (const c of crossingsOf(t)) {
    if (c.kind === 'planks') continue;
    const [near, far] = [-TRACK, TRACK].map((aside) => wayOver(v, t, c, 0.5 + aside));
    if (crossingLine(t.map, c.from, c.to, c.kind)!.water.some((tile) => t.busy[tile]))
      for (const points of [near, far]) {
        points.forEach((point, i) => {
          if (i) top.lineTo(...point);
          else top.moveTo(...point);
        });
        top.stroke({ width: 3, color: COLOURS.cartStreet, alpha: 0.9 });
      }
    const middle = (i: 0 | 1) => (near[1][i] + near[2][i]) / 2;
    const { carts } = crossingTraffic(t, c);
    const isBroken = c.damagedBay !== undefined;
    labels.push({
      x: middle(0),
      y: middle(1) - 34,
      words: isBroken ? NO_CARTS_OVER : CARTS_OVER(carts),
      colour: isBroken ? COLOURS.bad : COLOURS.ink,
    });
  }
}

/** The streets near wells, fountains and shrines. Baths reach so far that they would colour the whole town. */
function drawErrandReach(v: View, t: Town) {
  const tiles = t.state.blds.flatMap((b) => {
    const { reach } = BUILDINGS[b.kind];
    return b.kind === 'baths' || !reach
      ? []
      : [...stepsAround(t, doorsOf(t, b), reach + moreSteps(t, b)).keys()];
  });
  markBand(v, t, tiles);
}

// ---------- signs above buildings ----------
/** Higher than somebody who stands, in pixels. */
const OVER_GRASS = 70;
const LEAVES = ['leaf1', 'leaf2', 'leaf3'];
function findSigns(v: View, t: Town) {
  const signs: Sign[] = [];
  const best = bestQuality(t);
  const asked = new Set(askedNow(v, t));
  const add = (b: Bld, icon: string, isBad: boolean, home?: number) => {
    const [x, y] = footOf(v, t, b);
    const isLoud = b.id === v.chosen.bld || b.id === v.hints.over;
    signs.push({ x, y: y - tallness(v, t, b) - 8, icon, isBad, isLoud, home });
  };
  // In the plan of the carts the bridge has a label that says it.
  if (v.lens !== 'busy')
    for (const c of crossingsOf(t)) {
      const isBroken = c.damagedBay !== undefined && !c.ticksLeft;
      if (!isBroken && !isWorn(t, c)) continue;
      const [, [ax, ay], [bx, by]] = wayOver(v, t, c, 0.5);
      signs.push({
        x: (ax + bx) / 2,
        y: (ay + by) / 2 - 10,
        icon: 'repair',
        isBad: isBroken,
        isLoud: v.chosen.crossing === c.id,
      });
    }
  // From the day on which the players come until they leave.
  const stage = theatreOf(t);
  const phase = stage && showPhase(t, stage);
  if (stage && phase && ['rehearsing', 'playing', 'leaving'].includes(phase)) {
    add(stage, 'theatre', false);
    // On the grass no wall carries the sign, and it would hang before the faces of the players.
    if (stage.work!.done === 1) signs.at(-1)!.y -= OVER_GRASS;
  }
  for (const b of t.state.blds) {
    // A warm roof goes before everything else, in each plan.
    const stage = fireStage(t, b);
    if (stage) {
      add(b, stage === 'burning' ? 'burns' : 'smoke', stage !== 'smell');
      continue;
    }
    if (v.lens === 'safety') {
      const sign = safetySign(t, b);
      if (sign) add(b, sign, false);
      continue;
    }
    const lack = lackOfWork(t, b);
    if (lack) {
      add(b, lack, false);
      continue;
    }
    const lacks = lackOfWater(t, b);
    if (lacks) {
      add(b, lacks, lacks === 'fountain');
      continue;
    }
    if (isStuck(t, b)) {
      add(b, 'alert', true);
      continue;
    }
    if (b.kind === 'elite') {
      const sign = v.asked || b.site ? undefined : houseSign(v, t, b);
      if (sign) add(b, sign.icon, sign.isBad);
      continue;
    }
    if (b.kind !== 'plot' || !b.live) continue;
    if (v.asked) {
      if (asked.has(b.id)) add(b, v.asked.need, false, b.id);
      continue;
    }
    if (v.lens === 'busy') {
      if (wantsQuiet(t, b, best)) add(b, 'quiet', false, b.id);
      continue;
    }
    if (v.lens === 'beauty') {
      const leaves = leavesOf(t, b);
      if (leaves) add(b, LEAVES[leaves - 1], false);
      continue;
    }
    const lost = missingNeeds(t, b, b.q);
    if (lost.length && b.bad > 0) add(b, lost[0], true);
    else if (v.lens === 'missing') {
      const wanted = wantedBy(t, b, best);
      if (wanted) add(b, wanted, false, b.id);
    }
  }
  return signs;
}

/** A house that loses something says it always, and an empty plot says what it waits for. What a house wants for more shows only
 * in the plan. */
function houseSign(v: View, t: Town, b: Bld) {
  const goal = houseGoal(t, b);
  const need = firstCause(t, b, goal)?.need;
  if (v.lens === 'busy') return need === 'quiet' ? { icon: ELITE_SIGNS.quiet, isBad: false } : undefined;
  if (!need || v.lens === 'beauty') return undefined;
  const isBad = goal.falls && b.house!.bad > 0;
  return isBad || !liveLevel(b) || v.lens === 'missing' ? { icon: ELITE_SIGNS[need], isBad } : undefined;
}
/** Baths and fountains without water, and baths without wood: the water is cold, but nothing is broken. */
function lackOfWater(t: Town, b: Bld) {
  if (!t.rules.bigTown || !BUILDINGS[b.kind].water || b.site || b.paused) return;
  if (dryPlaces(t).has(b.id)) return 'fountain';
  return b.staffed && isCold(t, b) ? GOOD_ICONS.wood : undefined;
}
/** What a great work waits for, as the name of a drawing: the first of its goods, or hands. Hands come only when
 * all goods are there. */
export function lackOfWork(t: Town, b: Bld) {
  if (!b.work?.running || b.paused || isResting(t, b) || b.site || !doorsOf(t, b).length) return;
  if (isGreat(b.kind)) {
    // Its loads come one by one, and only the next one can stop it. What else is wrong has signs of its own.
    const rest = restOf(t, b);
    return rest?.good ? GOOD_ICONS[rest.good] : rest?.why === 'hands' ? 'hands' : undefined;
  }
  const [lack] = lackingGoods(b);
  if (lack) return GOOD_ICONS[lack[0]];
  return trouble(t, b) ? 'hands' : undefined;
}

/** Half of a sign in pixels. It is small and has the colour of paper, so that the workshops and the people under it come
 * first. Trouble is a square and a wish is a round, so the colour alone never says it. */
const SIGN = 12;
/** From its point on the roof to its lower edge. */
const TAIL = 6;
function showSigns(v: View, signs: Sign[]) {
  const key = JSON.stringify(signs);
  if (key === v.marks.signs) return;
  v.marks.signs = key;
  const layer = v.layers.signs;
  for (const old of layer.removeChildren()) old.destroy({ children: true });
  for (const { x, y, icon, isBad, isLoud, count } of signs) {
    const color = isBad ? COLOURS.bad : COLOURS.sign;
    const sign = new Container();
    const plate = new Graphics().poly([-4, -TAIL - 1, 4, -TAIL - 1, 0, 0]).fill(color);
    const middle = -TAIL - SIGN;
    if (isBad) plate.roundRect(-SIGN, middle - SIGN, 2 * SIGN, 2 * SIGN, 2);
    else plate.circle(0, middle, SIGN);
    plate.fill(COLOURS.signPaper).stroke({ width: isLoud ? 4 : 2, color });
    if (!isBad) plate.circle(0, middle, SIGN - 1.5).stroke({ width: 1, color: COLOURS.bronze });
    const picture = new Sprite(iconOf(v, icon));
    picture.anchor.set(0.5);
    picture.scale.set(20 / 48);
    picture.position.set(0, middle);
    if (count) {
      const text = new Text({ text: String(count), style: LABEL_STYLE });
      text.anchor.set(0.5);
      text.position.set(SIGN + 4 + text.width / 2, middle);
      const badge = new Graphics().roundRect(1, middle - 11, SIGN + text.width + 9, 22, 3).fill(COLOURS.ink);
      sign.addChild(badge, text);
    }
    sign.addChild(plate, picture);
    sign.position.set(x, y);
    layer.addChild(sign);
  }
  fitSigns(v);
}
/** Signs keep their size on the screen when the map comes nearer. Far away they get only a little smaller. */
const FAR_SIGN = 0.8;
function fitSigns(v: View) {
  const zoom = v.world.scale.x;
  const size = Math.min(1, Math.max(FAR_SIGN, zoom)) / zoom;
  for (const sign of v.layers.signs.children) if (sign.scale.x !== size) sign.scale.set(size);
}

function showLabels(v: View, labels: Label[]) {
  const key = JSON.stringify(labels);
  if (key === v.marks.labels) return;
  v.marks.labels = key;
  const layer = v.layers.labels;
  for (const old of layer.removeChildren()) old.destroy({ children: true });
  for (const { x, y, words, colour } of labels) {
    const label = new Container();
    const text = new Text({ text: words, style: LABEL_STYLE });
    text.anchor.set(0.5);
    // Words look like the note beside the pointer, the number of a round like the number in its panel.
    const isNumber = words.length < 3;
    const width = isNumber ? 26 : text.width + 20;
    label.addChild(
      new Graphics()
        .roundRect(-width / 2, -13, width, 26, isNumber ? 13 : 2)
        .fill(colour)
        .stroke({ width: 1, color: COLOURS.bronze }),
      text,
    );
    label.position.set(x, y);
    layer.addChild(label);
  }
}

// ---------- shapes ----------
/** The ground of a building. */
function outline(ground: Size, [x, y]: Point, larger = 1) {
  if (typeof ground !== 'number') return groundCorners(ground, larger).flatMap(([a, b]) => [x + a, y + b]);
  const [w, h] = [ground * TILE_X * larger, ground * TILE_Y * larger];
  return [x, y - h, x + w, y, x, y + h, x - w, y];
}

/** One calm band over these street tiles. A tile that is there twice is marked once. */
function markBand(v: View, t: Town, tiles: number[]) {
  // Without a line of its own the pen would draw round the last thing that somebody filled.
  if (!tiles.length) return;
  const { lines } = v.layers;
  const band = new Set(tiles);
  for (const tile of band) markTile(v, lines, t, tile, COLOURS.reach, 0.2);
  // A line round the band keeps it blue on every kind of street.
  for (const [from, to] of edgesOf(v, t, band)) lines.moveTo(...from).lineTo(...to);
  lines.stroke({ width: 2, color: COLOURS.reach, alpha: 0.75, cap: 'round' });
}
/** The sides of these tiles where the band ends, on the ground, also where a street climbs. */
export function edgesOf(v: View, t: Town, band: ReadonlySet<number>): [Point, Point][] {
  return [...band].flatMap((tile) => {
    const [x, y] = xyOf(t, tile);
    const corners = cornersOf(v, t, tile);
    return CORNER_SIDES.flatMap(([dx, dy], k): [Point, Point][] => {
      const goesOn = inside(t, x + dx, y + dy) && band.has(tileAt(t, x + dx, y + dy));
      return goesOn ? [] : [[corners[k], corners[(k + 1) % 4]]];
    });
  });
}
/** Behind which side of a tile lies the next one? Side k goes from corner k of cornersOf() to the next corner. */
const CORNER_SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/** The corners of a tile in the picture. A street that climbs has them at different heights. */
export function cornersOf(
  v: View,
  t: Town,
  tile: number,
  size = 1,
  shape = shapeOf(t),
  onDeck = false,
): Point[] {
  const [x, y] = xyOf(t, tile);
  const half = size / 2;
  const bridge = onDeck && crossingAt(t, tile)?.crossing;
  return [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ].map(([a, b]) => {
    const level =
      bridge && bridge.kind !== 'ferry'
        ? rampSide(t, tile, 2 * a, 2 * b)
        : shape.climbs[tile]
          ? streetAt(shape, tile, a, b)
          : t.map.height[tile];
    return project(v, t, x + 0.5 + a, y + 0.5 + b, level * LEVEL);
  });
}
function markTile(v: View, g: Graphics, t: Town, tile: number, color: number, alpha: number, size = 1) {
  g.poly(cornersOf(v, t, tile, size).flat()).fill({ color, alpha });
}

interface RouteStyle {
  colour: number;
  width: number;
  /** Rounds on the same street lie side by side. */
  lane: number;
  dashed?: boolean;
  open?: boolean;
}

/** A round closes on itself. A cart stops at the supplier. */
function drawRoute(v: View, t: Town, tiles: number[], { colour, width, lane, dashed, open }: RouteStyle) {
  if (tiles.length < 2) return;
  const g = v.layers.lines;
  const aside = 0.13 + lane * 0.09;
  // Two points for each step, a little to the right of the middle of the street.
  const points: Point[] = [];
  tiles.forEach((from, i) => {
    if (open && i === tiles.length - 1) return;
    const to = tiles[(i + 1) % tiles.length];
    const [ax, ay] = xyOf(t, from);
    const [bx, by] = xyOf(t, to);
    const [dx, dy] = [bx - ax, by - ay];
    for (const part of [0.2, 0.8]) {
      const x = ax + 0.5 + dx * part - dy * aside;
      const y = ay + 0.5 + dy * part + dx * aside;
      points.push(project(v, t, x, y, surfaceAt(t, x, y)));
    }
  });
  if (dashed) {
    for (let i = 0; i + 1 < points.length; i += 2) g.moveTo(...points[i]).lineTo(...points[i + 1]);
  } else {
    g.moveTo(...points[0]);
    for (const point of points.slice(1)) g.lineTo(...point);
    if (!open) g.closePath();
  }
  g.stroke({ width, color: colour, join: 'round', cap: 'round' });
  for (let i = 4; i * 2 < points.length; i += 6) drawArrow(g, points[i * 2], points[i * 2 + 1], colour);
}

/** An arrow halfway between two points. */
function drawArrow(g: Graphics, from: Point, to: Point, colour: number) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const x = (from[0] + to[0]) / 2;
  const y = (from[1] + to[1]) / 2;
  const corner = (turn: number, far: number) => [
    x + Math.cos(angle + turn) * far,
    y + Math.sin(angle + turn) * far,
  ];
  g.poly([...corner(0, 9), ...corner(2.4, 8), ...corner(-2.4, 8)]).fill(colour);
}

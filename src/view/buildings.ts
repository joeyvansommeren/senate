// Buildings on the map: standing in the town, or as flat blocks in the plans.

import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { BUILDINGS } from '../data/buildings';
import { HANDSOME_HOUSE, HOME_CLOTHS } from '../data/cast';
import { type Fronted, isOblong, type Size, type Span, sidesOf, spanOf } from '../data/footprint';
import { isGod, OPEN } from '../data/gods';
import { isGreat } from '../data/greatWorks';
import { BLOCK_COLOURS, COLOURS, MOTION } from '../data/look';
import { hasRoof, heatStep } from '../sim/fire';
import { tilesOf } from '../sim/ground';
import { hasPits } from '../sim/pitLand';
import { ruinsOf } from '../sim/ruins';
import type { Town } from '../sim/town';
import type { Bld, Kind } from '../sim/types';
import { aqueductUnder, topOfTower } from './aqueducts';
import { ARCH_BEHIND } from './archFront';
import { hasArt, show, sprite } from './art';
import { hillBand } from './bands';
import {
  depthOf,
  floorOf,
  isOnScreen,
  LEVEL,
  type Point,
  project,
  type Rect,
  screenRect,
  TILE_X,
  TILE_Y,
  toPicture,
  turned,
} from './camera';
import { coverAt } from './covered';
import { drawWalk, type Walk, walkParts } from './coveredWalk';
import { type Prop, propFrom, propsOfHome, propsOfWork } from './doors';
import { addDust, drawSmoke, heightAboveGround, isHearthLit } from './effects';
import { type EliteLayer, eliteLayers, layerName } from './elitePictures';
import { alphaStep, wantedAlpha } from './fade';
import { ovenSmoke, yardScene } from './farmyard';
import { type Flames, moveFlames, newFlames } from './fire';
import { godLayers } from './gods';
import {
  type GreatName,
  readGreatName,
  shadeOfGreat,
  smokeOfGreat,
  TURFED,
  tableOf,
  turnedPoint,
} from './greatParts';
import { frontOf } from './greatPicture';
import { hallLook } from './hallState';
import { type GreatLook, type HallPicture, lastWing, makeHall, moveHall } from './halls';
import { shapeOf } from './height';
import { type HomeLook, lightOf, lookOfHome } from './looks';
import { reducedMotion } from './motion';
import { isPen, newPen, type PenLayer } from './pens';
import {
  fieldLayer,
  firesOf,
  heapsOf,
  isBuildingSite,
  layerOf,
  placeOfWheel,
  sideOf,
  silverOnQuay,
  spriteName,
  WORK_BEHIND,
  WORK_INSIDE,
  WORK_LOOPS,
  WORK_NAMES,
} from './pictures';
import { isFlat } from './plans';
import { workBeat } from './poses';
import { lidsOf, PRESS_NAMES, PRESSING, pressMoves, pressSmokes, pressStage } from './presses';
import { quarryLook } from './quarry';
import { clothOfWinner, forgetRace, raceBodies } from './race';
import { isLitterOut } from './richPeople';
import { blocksOf, stoneOf } from './rockKinds';
import { siteWorkOf } from './siteWork';
import { groundPart, highOf, partsAbove, roofMark, type StackPart } from './stack';
import { type State, stateOf, turnsGrey } from './states';
import { isOpenHall, type Places, placesOf, withoutPlace } from './stock';
import { type Cut, forgetStrips, hideStrips, showStrips } from './strips';
import { keyOfTheatre, lowestOf, shadeOfTheatre, theatreLook } from './theatre';
import type { View } from './view';
import { warLayers } from './war/pictures';
import { layersOnYard } from './waterFoot';
import { lookOfYard } from './yard';

/** The picture of a building looks for news after so many milliseconds, and after each change of the layout. */
const LOOK_AGAIN = 250;
/** Work goes on so many milliseconds after the last goods, so that nothing stops and begins with each cart. People, fire
 * and smoke go on together, and stop together. */
const WORKS_ON = 4000;
/** Only these come and go with the carts. All other states show at once. */
const WITH_CARTS: State[] = ['waits', 'full', 'enough'];
/** One home gives dust at most once in this time. */
const DUST_AGAIN = 1500;

export interface BuildingPicture {
  box: Container;
  /** Missing while the town lies flat. */
  sprite?: Sprite;
  shade?: Sprite;
  /** The covered walk before it. */
  walk?: Walk;
  /** As long as this text is the same, the building is not made again. */
  key: string;
  name: string;
  foot: Point;
  depth: number;
  /** Pixels from the ground to the top. */
  high: number;
  state: State;
  /** The moment of the life clock at which it worked last. */
  worked: number;
  /** The person at work in an open workshop. */
  worker?: Sprite;
  /** What shows from behind that somebody works. */
  behind?: Sprite;
  /** The last bay of a scaffold that goes, and when. */
  bay?: { sprite: Sprite; until: number };
  /** The animals that are at home. */
  pen?: PenLayer;
  /** Two pictures of the fire on it: the one of now and the next one. */
  flames?: Flames;
  /** The people and the steam of a market hall or of large baths. */
  hall?: HallPicture;
  /** What lies on a rich house, from below. */
  layers?: { look: EliteLayer; sprite: Sprite }[];
  /** What lies in a store. */
  places?: Places;
  /** The part of the arch before the people who go through it. */
  front?: Sprite;
  /** When it came down to the ground. */
  landed: number;
  dusted: number;
  alpha: number;
}

/** The middle of a building on the ground, in the picture. */
export function footOf(v: View, t: Town, b: Fronted & { x: number; y: number }): Point {
  const [wide, deep] = sidesOf(b);
  if (b.kind === 'pump') {
    const { x, y, level } = placeOfWheel(v, t, b);
    return project(v, t, x, y, level * LEVEL);
  }
  // A hill carries only the seats of a theatre. Its stage lies on the low ground.
  const up = b.kind === 'theatre' ? lowestOf(t, b) * LEVEL : floorOf(t, b);
  return project(v, t, b.x + wide / 2, b.y + deep / 2, up);
}
export function depthOfBuilding(v: View, t: Town, b: Bld) {
  const { size } = BUILDINGS[b.kind];
  const [wide, deep] = sidesOf(b);
  const middle = depthOf(v, t, b.x + wide / 2, b.y + deep / 2);
  if (b.kind !== 'plot') return middle;
  if (!b.live) return middle + size - 0.25;
  // A cliff beside the plot can share the row of its nearest tile. Draw the
  // whole home just after that band, before anyone on the street in that row.
  const { isUneven } = shapeOf(t);
  return tilesOf(t, b).some((tile) => isUneven[tile]) ? hillBand(middle + size - 1) + 0.001 : middle;
}

/** Pixels from its foot to the top of its picture. */
const topOf = (t: Town, b: Bld, name: string) => (b.kind === 'aqueduct' ? topOfTower(t, b.id) : highOf(name));

/** Height of a building in pixels, as it is drawn now. */
export function tallness(v: View, t: Town, b: Bld) {
  return isFlat(v) ? 5 : Math.max(8, topOf(t, b, spriteName(v, t, b)) - halfHigh(b) * TILE_Y);
}

/** Half of the tiles from its left to its right corner in the picture, and from its back to its front one. For a square both are its
 * size, for any other building the mean of its two sides. */
const halfWide = (b: Fronted) => (sidesOf(b)[0] + sidesOf(b)[1]) / 2;
const halfHigh = (b: Fronted) => halfWide(b) / 2;
/** Does this building cover this point of the picture? "tall" is its height in pixels. */
export function covers([x, y]: Point, ground: Size, tall: number, px: number, py: number) {
  if (typeof ground !== 'number') {
    const across = (px - x) / TILE_X;
    // The two ends of its ground in this column of the picture.
    const [front, back] = edgesAt(ground, across);
    const down = (py - y) / TILE_Y;
    return front > back && down < front && down > back - tall / TILE_Y;
  }
  const size = ground;
  const side = Math.abs(px - x) / (size * TILE_X);
  const down = py - y;
  const half = size * TILE_Y * (1 - side);
  return side < 1 && down < half && down > -tall - half;
}
/** For a column of the picture, so many tiles to the right of the middle: how far its ground goes to the front and to the back. */
export function edgesAt([wide, deep]: Span, across: number): [front: number, back: number] {
  // Points of the ground are a to the right-down and b to the left-down, from the middle. Here a - b = across, and down is a + b.
  const front = 2 * Math.min(wide / 2, deep / 2 + across) - across;
  const back = 2 * Math.max(-wide / 2, -deep / 2 + across) - across;
  return [front, back];
}
/** The ground of a building as the picture sees it now. A square stays one number. */
export const groundNow = (v: Pick<View, 'turn'>, b: Fronted): Size => {
  const [wide, deep] = sidesOf(b);
  return wide === deep ? wide : v.turn % 2 ? [deep, wide] : [wide, deep];
};

/** The part of the picture where the town lives: its homes, the temple and the house of the potter. */
export function rectOfTown(v: View, t: Town): Rect {
  const places = t.state.blds.filter((b) => b.kind === 'plot' || b.kind === 'temple' || b.kind === 'family');
  const feet = places.map((b) => footOf(v, t, b));
  const across = feet.map(([x]) => x);
  const down = feet.map(([, y]) => y);
  return {
    left: Math.min(...across) - 2 * TILE_X,
    right: Math.max(...across) + 2 * TILE_X,
    top: Math.min(...down) - 5 * TILE_Y,
    bottom: Math.max(...down) + 2 * TILE_Y,
  };
}

/** The part of the picture that a building covers. */
export function rectOfBuilding(v: View, t: Town, b: Bld): Rect {
  const [x, y] = footOf(v, t, b);
  const size = halfWide(b);
  return {
    left: x - size * TILE_X,
    right: x + size * TILE_X,
    top: y - Math.max(size * TILE_Y, tallness(v, t, b)),
    bottom: y + size * TILE_Y,
  };
}
/** The part of the screen that a building covers. */
export function screenRectOf(v: View, t: Town, b: Bld): Rect {
  const [x, y] = footOf(v, t, b);
  const size = halfWide(b);
  const { world } = v;
  const scale = world.scale.x;
  return {
    left: world.x + (x - size * TILE_X) * scale,
    right: world.x + (x + size * TILE_X) * scale,
    top: world.y + (y - Math.max(size * TILE_Y, tallness(v, t, b))) * scale,
    bottom: world.y + (y + size * TILE_Y) * scale,
  };
}

/** The building drawn at this point of the screen, front ones first. A hill may lie before it. */
export function buildingUnder(v: View, t: Town, screenX: number, screenY: number): Bld | undefined {
  const p = toPicture(v, screenX, screenY);
  const isCovered = coverAt(v, t, p);
  const found = [...t.state.blds]
    .sort((a, b) => depthOfBuilding(v, t, b) - depthOfBuilding(v, t, a))
    .find(
      (b) =>
        covers(footOf(v, t, b), groundNow(v, b), tallness(v, t, b), p.x, p.y) &&
        !isCovered(depthOfBuilding(v, t, b), floorOf(t, b)),
    );
  // The arches of an aqueduct are a part of it.
  const line = aqueductUnder(v, t, screenX, screenY);
  return line && (!found || line.depth > depthOfBuilding(v, t, found)) ? t.bld(line.id) : found;
}

// ---------- drawing ----------
/** No building reaches farther than this from its foot, and a high one twice as far up. */
const PHOTO_EDGE = 200;

export function drawBuildings(v: View, t: Town, now: number) {
  const flat = isFlat(v);
  const news = [t.revision, Math.floor(now / LOOK_AGAIN), v.turn, flat, v.lens === 'safety'].join();
  if (v.isPhoto) {
    // Only what the picture shows, and each time again: a view for pictures draws each place once.
    const { left, right, top, bottom } = screenRect(v);
    for (const b of t.state.blds) {
      const [x, y] = footOf(v, t, b);
      const isNear = x > left - PHOTO_EDGE && x < right + PHOTO_EDGE && y > top - PHOTO_EDGE;
      if (isNear && y < bottom + 2 * PHOTO_EDGE) renew(v, t, b, flat, true, now);
    }
  } else if (news !== v.buildingNews) {
    const isFirst = !v.buildingNews;
    v.buildingNews = news;
    for (const b of t.state.blds) renew(v, t, b, flat, isFirst, now);
    // One that burnt goes softly: see ruins.ts.
    const burnt = new Set(ruinsOf(t).map((r) => r.id));
    for (const id of v.buildings.keys()) if (!t.bld(id) && !burnt.has(id)) forgetBuilding(v, id);
  }
  const screen = screenRect(v);
  const step = alphaStep(v, now);
  const still = reducedMotion();
  for (const b of t.state.blds) {
    const picture = v.buildings.get(b.id);
    if (picture) drawBuilding(v, t, b, picture, isOnScreen(screen, rectOf(b, picture)), step, now, still);
  }
}

const rectOf = (b: Bld, { foot: [x, y], high }: BuildingPicture) => {
  const size = halfWide(b);
  return {
    left: x - size * TILE_X - 40,
    right: x + size * TILE_X + 40,
    top: y - high - 70,
    bottom: y + size * TILE_Y + 20,
  };
};

/** Looks at the rules again, and makes the picture new if it changed. */
function renew(v: View, t: Town, b: Bld, flat: boolean, isFirst: boolean, now: number) {
  let picture = v.buildings.get(b.id);
  const rules = stateOf(t, b);
  // While the town stands still, and when the player closes a workplace, the picture says at once what is true.
  const holds = WITH_CARTS.includes(rules) && !v.life.isStill;
  const last = holds ? (picture?.worked ?? Number.NEGATIVE_INFINITY) : Number.NEGATIVE_INFINITY;
  const worked = rules === 'works' ? v.life.clock : last;
  const state = v.life.clock - worked < WORKS_ON ? 'works' : rules;
  const name = spriteName(v, t, b, state);
  // The rows that the cloth covers are there only in the warm months.
  const layer =
    b.site || name.startsWith('brickyard_2') ? undefined : (layerOf(b.kind, state) ?? fieldLayer(t, name));
  const rich = flat ? [] : b.kind === 'elite' ? eliteLayers(t, b, isLitterOut(v, t, b)) : firesOf(b, state);
  const look = b.kind === 'plot' ? lookOfHome(b) : undefined;
  const burns = state === 'burns';
  const props = burns ? [] : look ? propsOfHome(v, t, b, look.shape) : propsOfWork(b, state);
  const places = isOpenHall(b.kind) && !b.site ? placesOf(b, picture?.places) : undefined;
  const heaps = places ? withoutPlace(b, places) : heapsOf(b);
  const lies = (places ?? []).map((pile) => (pile ? pile.good + pile.size : ''));
  const silver = silverOnQuay(b);
  const won = look ? clothOfWinner(t, b) : undefined;
  const things = [
    silver,
    ...lies,
    ...heaps.map((heap) => heap.good + heap.size),
    ...props.map((one) => one.name),
  ];
  const heat = v.lens === 'safety' && hasRoof(b) ? heatStep(b.heat) : undefined;
  const floors = partsAbove(name, v.ground.place);
  const great = flat ? undefined : greatLook(t, b);
  const altar = flat
    ? []
    : [...godLayers(t, b), ...warLayers(t, b, sideOf(v, t, b)), ...layersOnYard(t, b)].map(
        (one) => `${one}_${sideOf(v, t, b)}`,
      );
  const more = b.site || burns ? [] : jarsAndLamps(t, b, name);
  // Who comes to a show and goes home again needs no new picture.
  const shown = picture?.hall?.look;
  if (great?.what === 'theatre' && shown?.what === 'theatre') shown.seated = great.seated;
  // The arm of a crane turns in the same picture.
  if (great?.what === 'yard' && shown?.what === 'yard') shown.arm = great.arm;
  const key = [
    v.turn,
    name,
    layer,
    ...rich.map((one) => one.name + one.variant),
    flat,
    burns,
    heat,
    b.q,
    b.portico,
    floors.at(-1)?.name,
    ...more,
    ...altar,
    great?.what === 'theatre' ? keyOfTheatre(great) : JSON.stringify(great, withoutArm),
    ...things,
    won,
    // The water tower is a picture of its own, and this one has to know how high it is.
    b.kind === 'aqueduct' && b.work?.done,
  ].join();
  if (picture?.key !== key) {
    const old = picture;
    const foot = footOf(v, t, b);
    // The same animals go on in the new picture.
    let pen: PenLayer | undefined = old?.name === name ? old.pen : undefined;
    pen?.box.removeFromParent();
    destroyPicture(old);
    const made = flat
      ? { box: flatBlock(v, b, foot, heat) }
      : great
        ? standingHall(v, great, name, foot, b.id)
        : standingBuilding(v, name, foot, stoneOf(t), places);
    let walk: Walk | undefined;
    const side = Number(name.slice(-1));
    const layers = rich.map((one) => ({
      look: one,
      sprite: made.box.addChild(sprite(layerName(one, side, 0))),
    }));
    if (!flat && !great) {
      if (layer) made.box.addChild(sprite(`${layer}_1_0_${name.slice(-1)}`));
      addFloors(
        made.box,
        altar
          .flatMap((one) => (hasArt(`${one}_s`) ? [`${one}_s`, one] : [one]))
          .map((one) => ({ name: one, up: 0 })),
      );
      const mark = look && roofMark(name, look.roof);
      if (mark) addFloors(made.box, [mark]);
      if (look) addCloth(made.box, name, look, won);
      // The lamp of a high house burns on its ground floor.
      addFloors(
        made.box,
        more.map((one) => ({ name: `${one}_${name.slice(-1)}`, up: 0 })),
      );
      addFloors(made.box, floors, look);
      if (b.portico !== undefined) walk = addWalk(made.box, Number(name.slice(-1)), BUILDINGS[b.kind].size);
      if (isPen(b.kind) && !b.site) pen ??= newPen();
      if (pen) made.box.addChild(pen.box);
      addProps(made.box, props, Number(name.slice(-1)));
      addHeaps(made.box, b.kind, heaps, stoneOf(t));
      if (silver) addSilver(made.box, silver, Number(name.slice(-1)));
    }
    const flames = burns && !flat ? newFlames(name) : undefined;
    if (flames) made.box.addChild(...flames);
    picture = {
      ...made,
      walk,
      layers,
      key,
      name,
      foot,
      depth: depthOfBuilding(v, t, b),
      high: topOf(t, b, name),
      state,
      worked,
      landed: old?.landed ?? (isFirst || reducedMotion() ? -1e9 : now),
      dusted: old?.dusted ?? -1e9,
      alpha: old?.alpha ?? 1,
      pen,
      flames,
    };
    picture.box.zIndex = picture.depth;
    if (old && !flat) picture.bay = lastBay(old, picture, now);
    v.layers.things.addChild(picture.box);
    v.buildings.set(b.id, picture);
    if (old && isBuildingSite(old.name) && old.name.split('_')[0] !== name.split('_')[0]) improve(v, b, now);
  }
  Object.assign(picture, { places, worked, state });
  // The goods in it get the same colour as the building.
  const light = b.live && look ? lightOf(look, b.q) : COLOURS.white;
  if (picture.sprite) picture.box.tint = turnsGrey(b.kind, state) ? COLOURS.offTint : light;
  showWorker(b, picture, state === 'works');
}

/** When a stage of a great work is ready, its scaffold does not vanish at once: the last bay stays for a moment, and then
 * goes. Without movement the finished work shows directly. */
function lastBay(old: BuildingPicture, picture: BuildingPicture, now: number): BuildingPicture['bay'] {
  const side = Number(picture.name.slice(-1));
  if (Number(old.name.slice(-1)) !== side || reducedMotion()) return undefined;
  const until = now + MOTION.lastBay;
  if (old.hall && picture.hall) {
    const wing = lastWing(old.hall.look, picture.hall.look, side);
    if (!wing) return undefined;
    const one = picture.box.addChild(sprite(wing.name));
    // Over the new wing that stands in the same place.
    one.zIndex = wing.depth + 5;
    return { sprite: one, until };
  }
  const [, stage] = /^templew_(\d)/.exec(old.name) ?? [];
  if (!stage || !picture.name.startsWith(`temple_${stage}_`)) return undefined;
  return { sprite: picture.box.addChild(sprite(`templebay_${stage}_0_${side}`)), until };
}

/** The potter at his wheel, the baker at his table, the woman at the loom: only while there is work. */
function showWorker(b: Bld, picture: BuildingPicture, isThere: boolean) {
  const { box, sprite: house, worker, name } = picture;
  if (b.kind === 'farmhouse' && house) {
    if (picture.worker) return;
    // Its scenes lie on the house. See farmyard.ts.
    picture.behind = box.addChildAt(sprite('puff_0'), 1);
    picture.worker = box.addChildAt(sprite('puff_0'), 2);
    return;
  }
  if (b.kind in PRESS_NAMES && house) {
    picture.worker ??= box.addChildAt(sprite('puff_0'), 1);
    return;
  }
  if (!house || !WORK_INSIDE[b.kind]) return;
  if (!isThere) {
    worker?.destroy();
    picture.behind?.destroy();
    picture.worker = picture.behind = undefined;
  } else if (!worker) {
    if (WORK_BEHIND[b.kind]) picture.behind = box.addChild(sprite(behindName(b, name, 0)));
    picture.worker = sprite(workName(b, name, 0));
    // On the building and its fire, under the heaps before it.
    box.addChildAt(picture.worker, layerOf(b.kind, picture.state) ? 2 : 1);
  }
}
/** Milliseconds of one of the eight pictures of the wheel. Two people tread it slowly. */
const WHEEL_TIME = 170;
function showOrHide(one: Sprite | undefined, name: string | undefined, side: string) {
  if (!one) return;
  one.visible = !!name;
  if (name) show(one, `${name}_${side}`);
}
function behindName(b: Bld, name: string, clock: number) {
  const { pictures, time } = WORK_BEHIND[b.kind]!;
  return `${b.kind}_sign_${1 + (Math.floor(clock / time + b.id * 0.4) % pictures)}_0_${name.slice(-1)}`;
}
const workName = (b: Bld, name: string, beat: number) =>
  `${WORK_NAMES[b.kind] ?? `${b.kind}_work`}_${beat + 1}_0_${name.slice(-1)}`;
function beatOf(b: Bld, clock: number) {
  const time = WORK_INSIDE[b.kind]!;
  const loop = WORK_LOOPS[b.kind];
  return loop ? Math.floor(clock / time) % loop : workBeat(clock, time, b.id);
}

function drawBuilding(
  v: View,
  t: Town,
  b: Bld,
  picture: BuildingPicture,
  isVisible: boolean,
  step: number,
  now: number,
  still: boolean,
) {
  const { box, shade, walk, foot, name } = picture;
  const clock = still ? 0 : v.life.clock;
  if (box.visible !== isVisible) box.visible = isVisible;
  if (shade && shade.visible !== isVisible) shade.visible = isVisible;
  const wanted = wantedAlpha(v, b);
  picture.alpha =
    Math.abs(wanted - picture.alpha) < 0.02 ? wanted : picture.alpha + (wanted - picture.alpha) * step;
  box.alpha = picture.alpha;
  if (walk) drawWalk(v, walk, picture, isVisible);
  if (hasColumns(b.kind) && picture.sprite) drawInColumns(v, t, b, picture, isVisible);
  if (isVisible) {
    box.y = foot[1] - (still ? 0 : heightAboveGround(picture.landed, now));
    // The fountain has four pictures of moving water in the place of the floors.
    if (b.kind === 'fountain' && picture.sprite && !b.site)
      show(picture.sprite, name.replace('_1_', `_${(Math.floor((still ? 0 : now) / 170 + b.id) % 4) + 1}_`));
    for (const { look, sprite: one } of picture.layers ?? [])
      if (look.pictures > 1) show(one, layerName(look, Number(name.slice(-1)), clock + b.id * 700));
    if (b.kind === 'pump' && picture.sprite && name.startsWith('treadpump_2'))
      show(picture.sprite, name.replace('_2_', `_${2 + (Math.floor(clock / WHEEL_TIME + b.id) % 8)}_`));
    if (b.kind === 'farmhouse') {
      const side = name.slice(-1);
      showOrHide(picture.worker, yardScene(t, b, picture.state, clock), side);
      showOrHide(picture.behind, ovenSmoke(t, b, picture.state, clock), side);
    } else if (b.kind in PRESS_NAMES) {
      const moves = pressStage(t, b) === PRESSING ? pressMoves(b, clock) : undefined;
      showOrHide(picture.worker, moves, name.slice(-1));
    } else if (picture.worker) show(picture.worker, workName(b, name, beatOf(b, clock)));
  }
  if (isVisible && picture.behind && WORK_BEHIND[b.kind]) show(picture.behind, behindName(b, name, clock));
  if (picture.bay && now > picture.bay.until) {
    picture.bay.sprite.destroy();
    picture.bay = undefined;
  }
  if (isVisible && picture.hall) moveHall(picture.hall, v.life.clock);
  if (isVisible && picture.flames) moveFlames(v, picture.flames, name);
  const isHome = b.kind === 'plot';
  if (isHome && !v.smoke.has(b.id) && !(v.hasSnow && isHearthLit(b))) return;
  const hasPot = !!siteWorkOf(t, b, name)?.fire;
  const isWarm = hasPot
    ? true
    : isHome
      ? v.hasSnow && isHearthLit(b)
      : b.kind in PRESS_NAMES
        ? !b.site && pressSmokes(t, b)
        : isGod(b.kind)
          ? (b.work?.done ?? 0) >= OPEN
          : isGreat(b.kind)
            ? !!smokeOfGreat(t, b)
            : picture.state === 'works';
  const smokes = isVisible && !!picture.sprite && isWarm;
  drawSmoke(
    v,
    t,
    b,
    smokes ? foot : undefined,
    isGod(b.kind) && !hasPot ? sideOf(v, t, b) : Number(name.slice(-1)),
    picture.depth,
    picture.alpha,
    clock,
    picture.high,
    name,
  );
}

/** What wine, oil and beer add to the picture of a house: the lids of closed jars, full jars or a tap at a food shop, and a
 * lit lamp in a Handsome home. The names have no side yet. */
function jarsAndLamps(t: Town, b: Bld, name: string): string[] {
  const lids = lidsOf(t, b);
  if (lids) return [lids];
  if (b.kind === 'food' && name.startsWith('food_1')) {
    if (b.stock.wine) return ['food_jars_1_0'];
    if (b.stock.beer) return ['food_tap_1_0'];
  }
  const isLit = name.startsWith(HANDSOME_HOUSE.picture) && b.live && (b.oil ?? 0) > 0;
  return isLit ? [`${HANDSOME_HOUSE.picture}_lamp_1_${name.split('_')[2]}`] : [];
}
const withoutArm = (part: string, what: unknown) => (part === 'arm' ? undefined : what);
function greatLook(t: Town, b: Bld): GreatLook | undefined {
  if (b.kind === 'theatre') return theatreLook(t, b);
  if (b.kind !== 'quarry') return hallLook(t, b);
  if (b.site) return undefined;
  return hasPits(t) ? lookOfYard(t, b) : quarryLook(t, b);
}

/** A hall of 5 x 5 tiles is a set of parts, and only its shade is one picture. */
function shadeOf(look: GreatLook, name: string) {
  // The shade of a quarry falls on its own yard, so it is one of its parts.
  if (look.what === 'quarry') return undefined;
  if (look.what === 'theatre') return shadeOfTheatre(look, Number(name.slice(-1)));
  // That of a yard is the same for all rocks.
  return `${look.what === 'yard' ? name.replace(/_\d_(\d)$/, '_0_$1') : name}_s`;
}
function standingHall(v: View, look: GreatLook, name: string, [x, y]: Point, seed: number) {
  const { box, sprite: ground, hall } = makeHall(look, Number(name.slice(-1)), seed);
  box.position.set(x, y);
  const shadeName = shadeOf(look, name);
  const shade = shadeName ? v.layers.shades.addChild(sprite(shadeName, x, y)) : undefined;
  return { box, sprite: ground, shade, hall };
}

/** The middle one of the three places in the yard of a store, and the tiles between two of them: see PADS in art/town.py. */
const YARD_MIDDLE = 4;
const YARD_STEP = 0.95;
/** On the grass round a track the picture of the work has its own shade. So the other one lies only on the land outside its plot. */
function shadeOutside(shade: Sprite, { kind, side }: GreatName) {
  const [wide, deep] = tableOf(kind).size;
  const corners = [
    [-wide, -deep],
    [wide, -deep],
    [wide, deep],
    [-wide, deep],
  ].map(([x, y]) => turnedPoint(x / 2, y / 2, side));
  const plot = new Graphics()
    .poly(corners.flatMap(([a, b]) => [(a + b) * TILE_X, (a - b) * TILE_Y]))
    .fill(0xffffff);
  plot.position.copyFrom(shade.pivot);
  shade.addChild(plot);
  shade.setMask({ mask: plot, inverse: true });
}
function standingBuilding(v: View, name: string, [x, y]: Point, stone: number, places: Places = []) {
  const box = new Container();
  const picture = sprite(groundPart(name));
  const great = readGreatName(name);
  const shadeName = great ? shadeOfGreat(great) : `${name}_s`;
  const shade = shadeName && hasArt(shadeName) ? sprite(shadeName, x, y) : undefined;
  if (shade && great && TURFED.includes(great.kind)) shadeOutside(shade, great);
  box.addChild(picture);
  const [kind, , , side] = name.split('_');
  places.forEach((pile, i) => {
    if (!pile) return;
    // Blocks lie only in the yard of a store. From the front its three places look alike, so one picture is enough: it
    // moves along the front.
    const rock = blocksOf(pile.good, stone);
    if (rock !== undefined && (side === '0' || side === '3')) {
      const far = (i - YARD_MIDDLE) * YARD_STEP;
      const down = side === '0' ? far * TILE_Y : -far * TILE_Y;
      const middle = `${kind}_stone${rock}_${pile.size}_1_${side}`;
      box.addChild(sprite(middle, Math.round(far * TILE_X), Math.round(down)));
      return;
    }
    const what = rock !== undefined ? `stone${rock}_${pile.size}_${i - 3}` : `${pile.good}_${pile.size}_${i}`;
    box.addChild(sprite(`${kind}_${what}_${side}`));
  });
  box.position.set(x, y);
  if (shade) v.layers.shades.addChild(shade);
  return { box, sprite: picture, shade };
}

/** Behind its building the covered walk of a family is a part of the same picture. Before it, it stands on its own. */
function addWalk(box: Container, side: number, size: number): Walk | undefined {
  const parts = walkParts(side, size);
  for (const { name, x, y } of parts) box.addChildAt(sprite(`${name}_s`, x, y), 0);
  const bodies = parts.map(({ name, x, y }) => sprite(name, x, y));
  if (!parts[0].isBehind) return { bodies, side, size };
  for (const body of bodies) box.addChildAt(body, 0);
  return undefined;
}

/** The awnings of a home have a colour of their own, which does not follow from its walls. */
function addCloth(box: Container, name: string, { cloth }: HomeLook, won?: number) {
  const [, home, rest] = /^(home2s?|home3)_(.+)$/.exec(name) ?? [];
  if (!home) return;
  const stripes = sprite(`${home}_cloth_${rest}`);
  stripes.tint = won ?? HOME_CLOTHS[cloth];
  box.addChild(stripes);
}

/** What a Handsome home has above its ground floor. */
function addFloors(box: Container, floors: StackPart[], look?: HomeLook) {
  for (const { name, up, isCloth } of floors) {
    const part = sprite(name, 0, -up);
    if (isCloth && look) part.tint = HOME_CLOTHS[look.cloth];
    box.addChild(part);
  }
}

/** Small things before the door. */
function addProps(box: Container, props: Prop[], side: number) {
  for (const one of props) {
    const seen = propFrom(one, side);
    if (!seen) continue;
    const { name, x, y, up } = seen;
    if (!up && hasArt(`${name}_s`)) box.addChild(sprite(`${name}_s`, x, y));
    box.addChild(sprite(name, x, y - up));
  }
}

/** The bars wait on the planks beside the water, from the middle of the quay when it looks to side 0. */
const SILVER_AT: Point = [0.7, 0.55];
function addSilver(box: Container, size: number, side: number) {
  const [a, c] = turned(...SILVER_AT, 0, side);
  const [x, y] = [Math.round((a - c) * TILE_X), Math.round((a + c) * TILE_Y)];
  box.addChild(sprite(`pile_silver_${size}`, x, y));
}

/** Pixels further down. Every corner of a sauce yard has a vat, a kettle or a wall, so its heaps stand
 * on the kerb before it. */
const HEAPS_DOWN: Partial<Record<Kind, number>> = { sauceyard: 11 };
/** Heaps of goods at the front corner, where no wall hides them. In a store only those that found no place inside. */
function addHeaps(box: Container, kind: Kind, heaps: ReturnType<typeof heapsOf>, stone: number) {
  const down = HEAPS_DOWN[kind] ?? 0;
  const { size } = BUILDINGS[kind];
  heaps.forEach(({ good, size: much }, i) => {
    const x = (i - (heaps.length - 1) / 2) * 30;
    const y = size * TILE_Y - 7 - Math.abs(x) / 2 + down;
    const rock = blocksOf(good, stone);
    box.addChild(sprite(`pile_${rock === undefined ? good : `stone${rock}`}_${much}`, x, y));
  });
}

/** Makes a colour darker. */
function shaded(colour: number, factor: number) {
  const part = (shift: number) => Math.min(255, Math.round(((colour >> shift) & 255) * factor));
  return (part(16) << 16) | (part(8) << 8) | part(0);
}

/** The four corners of a ground as large as this, with its middle at 0, 0: back, right, front, left. */
export function groundCorners(
  ground: Size,
  larger = 1,
): [back: Point, right: Point, front: Point, left: Point] {
  const [wide, deep] = spanOf(ground).map((side) => (side / 2) * larger);
  const at = (a: number, b: number): Point => [(a - b) * TILE_X, (a + b) * TILE_Y];
  return [at(-wide, -deep), at(wide, -deep), at(wide, deep), at(-wide, deep)];
}
/** A slab of so many tiles, "up" pixels thick, with its middle at 0, 0. */
export function flatSlab(ground: Size, colour: number, up: number) {
  const edge = 0.07;
  if (typeof ground !== 'number') return oblongSlab([ground[0] - 2 * edge, ground[1] - 2 * edge], colour, up);
  const half = (ground - 2 * edge) / 2;
  const w = 2 * half * TILE_X;
  const h = 2 * half * TILE_Y;
  return new Graphics()
    .poly([-w, 0, 0, h, 0, h - up, -w, -up])
    .fill(shaded(colour, 0.86))
    .poly([w, 0, 0, h, 0, h - up, w, -up])
    .fill(shaded(colour, 0.66))
    .poly([0, -h - up, w, -up, 0, h - up, -w, -up])
    .fill(colour);
}
function oblongSlab(ground: Span, colour: number, up: number) {
  const [back, right, front, left] = groundCorners(ground);
  const wall = (from: Point, to: Point) => [...from, ...to, to[0], to[1] - up, from[0], from[1] - up];
  return new Graphics()
    .poly(wall(left, front))
    .fill(shaded(colour, 0.86))
    .poly(wall(right, front))
    .fill(shaded(colour, 0.66))
    .poly([back, right, front, left].flatMap(([x, y]) => [x, y - up]))
    .fill(colour);
}
/** Pixels of its thickness. */
export const SLAB = 5;
/** The low block that stands for a building while the town lies flat. */
function flatBlock(v: View, b: Bld, [x, y]: Point, heat?: number) {
  const { size } = BUILDINGS[b.kind];
  const ground = groundNow(v, b);
  const isPlot = b.kind === 'plot';
  const own = !isPlot ? BLOCK_COLOURS.other : b.live ? BLOCK_COLOURS.homes[b.q] : BLOCK_COLOURS.plot;
  const colour = heat === undefined ? own : COLOURS.heat[heat];
  const up = isPlot && !b.live ? 1 : SLAB;
  const block = flatSlab(ground, colour, up);
  const drawing = v.icons.get(b.kind);
  if (!isPlot && drawing) {
    const small = size === 1;
    const icon = new Sprite(drawing);
    icon.anchor.set(0.5);
    icon.position.set(0, -up);
    icon.scale.set(small ? 0.52 : 0.8);
    const plate = new Graphics()
      .ellipse(0, -up, small ? 20 : 28, small ? 15 : 22)
      .fill(COLOURS.iconPlate)
      .stroke({ width: 2, color: COLOURS.sign });
    block.addChild(plate, icon);
  }
  block.position.set(x, y);
  return block;
}
/** For signs without a drawing. */
export const iconOf = (v: View, name: string) => v.icons.get(name) ?? v.icons.get('alert') ?? Texture.EMPTY;

// ---------- one that is longer than wide ----------
/** Who stands beside the far end of a long building stands before its wall and still higher in the picture than its middle. So one
 * place in the row from back to front is not enough. Its picture is cut into columns of half a tile, and each takes the place of the
 * ground that it stands on. For a square all columns have the same place, so a square needs no cut. */
const COLUMN = 0.5;
/** A long one, because one place from back to front is not enough for it. And the amphitheatre, because people run on its sand. */
const hasColumns = (kind: Kind) => isOblong(kind) || kind === 'amphitheatre';
export function placeOfColumn(ground: Size, across: number): number {
  const [front, back] = edgesAt(spanOf(ground), across);
  return (front + back) / 2;
}
function drawInColumns(v: View, t: Town, b: Bld, picture: BuildingPicture, isVisible: boolean) {
  const { sprite: whole, box, foot, depth, alpha } = picture;
  whole!.visible = false;
  if (!isVisible) return hideStrips(picture);
  const ground = groundNow(v, b);
  const [wide, deep] = spanOf(ground);
  const end = (wide + deep) / 2 - COLUMN / 2;
  const cut: Cut = (x) => {
    const column = Math.floor((x - foot[0]) / TILE_X / COLUMN);
    // What hangs over the ground at its two ends goes with the last column.
    const across = Math.max(-end, Math.min(end, (column + 0.5) * COLUMN));
    return { depth: depth + placeOfColumn(ground, across), until: foot[0] + (column + 1) * COLUMN * TILE_X };
  };
  // The street goes on below the arch: the whole picture lies behind who walks there, and a part of it before him.
  const front = b.kind === 'greatArch' && frontOf(groundPart(picture.name));
  if (front) {
    whole!.visible = true;
    box.zIndex = depth - ARCH_BEHIND;
    picture.front ??= new Sprite();
    picture.front.texture = front;
    picture.front.pivot.copyFrom(whole!.pivot);
    return showStrips(v, picture, [picture.front], [foot[0], box.y], cut, alpha);
  }
  const more = raceBodies(v, t, b, picture, Number(picture.name.slice(-1)));
  showStrips(v, picture, [whole!, ...more], [foot[0], box.y], cut, alpha);
}

// ---------- a home that grows ----------
/** It lands again, with some dust. While the scaffolding stands, both wait for the end of it. */
export function pop(v: View, t: Town, id: number, now: number) {
  const b = t.bld(id);
  if (b && !b.change) improve(v, b, now);
}
function improve(v: View, b: Bld, now: number) {
  const picture = v.buildings.get(b.id);
  if (!picture || reducedMotion() || now - picture.dusted < DUST_AGAIN) return;
  picture.landed = now;
  picture.dusted = now;
  if (picture.box.visible) addDust(v, picture.foot, BUILDINGS[b.kind].size, picture.depth, now);
}

// ---------- forgetting ----------
function destroyPicture(picture: BuildingPicture | undefined) {
  if (picture) {
    forgetStrips(picture);
    forgetRace(picture);
    picture.front?.destroy();
  }
  picture?.box.destroy({ children: true });
  picture?.shade?.destroy({ children: true });
  if (!picture?.walk) return;
  forgetStrips(picture.walk);
  for (const body of picture.walk.bodies) body.destroy();
}
export function forgetBuilding(v: View, id: number) {
  const picture = v.buildings.get(id);
  destroyPicture(picture);
  if (picture?.pen && !picture.pen.box.destroyed) picture.pen.box.destroy({ children: true });
  v.smoke.get(id)?.destroy();
  v.buildings.delete(id);
  v.smoke.delete(id);
  v.fronts.delete(id);
}
export function forgetAllBuildings(v: View) {
  for (const id of v.buildings.keys()) forgetBuilding(v, id);
  v.fronts.clear();
  v.buildingNews = '';
}

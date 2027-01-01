// Which picture belongs to the present state of a building. Names are kind_floors_variant_side.

import { BRICKS } from '../data/bricks';
import { BUILDINGS } from '../data/buildings';
import { HANDSOME_HOUSE } from '../data/cast';
import { isOblong, sidesOf } from '../data/footprint';
import { isGod } from '../data/gods';
import { LOAD, ROOM } from '../data/goods';
import { isGreat } from '../data/greatWorks';
import { tileHash } from '../data/hash';
import { SETTLE_MONTHS } from '../data/homes';
import { IN_WATER } from '../data/shore';
import { DEEP } from '../data/terrain';
import { BARGE } from '../data/trade';
import { pictureLevel } from '../sim/beauty';
import { today } from '../sim/calendar';
import { waitOf } from '../sim/goods';
import { isOnSlope, lowSides } from '../sim/greatGround';
import { inside, tileAt } from '../sim/ground';
import { hasPeople } from '../sim/homes';
import { boatsAshore } from '../sim/land';
import { hasPits } from '../sim/pitLand';
import { workedPart } from '../sim/seasons';
import { isWharf, needsShore, shoreSide } from '../sim/shoreSide';
import { siteStage } from '../sim/sites';
import { trouble } from '../sim/staff';
import { familyStage } from '../sim/story';
import { theatreBack } from '../sim/theatreLand';
import type { Town } from '../sim/town';
import type { Bld, Good, Kind } from '../sim/types';
import { hasWideWater } from '../sim/waters';
import { SIDES } from './camera';
import type { EliteLayer as MovingLayer } from './elitePictures';
import { ELITE_SITE, eliteLook } from './elitePictures';
import { EMPTY_YARD, isCold } from './farmyard';
import { godLook, godSide } from './gods';
import { greatLook, greatVariant, tableOf } from './greatParts';
import { hallNameOf } from './hallState';
import { lookOfHome } from './looks';
import { PRESS_NAMES, pressStage } from './presses';
import { QUARRY_NAME, quarryNameOf } from './quarry';
import { shoreStage, weirSide } from './shore';
import { hasPeople as hasItsPeople, type State } from './states';
import { isOpenHall } from './stock';
import { THEATRE_NAME, theatreNameOf } from './theatre';
import { theatreSide } from './theatreGround';
import type { View } from './view';
import { isWarSite, warSite } from './war/pictures';
import { burnsPitch, waterLook } from './waterPictures';
import { YARD_NAME } from './yard';

/** Sprites that exist in more than one version. */
const VARIANTS: Partial<Record<string, number>> = {
  food: 2,
};
/** These have a picture for a home that is calm for some months. */
const SETTLED_QUALITIES = [1, 2];
/** The channel comes from one side, so the tower does not turn to a street. */
const FIXED_FRONT: Partial<Record<Kind, number>> = {
  // An oval has stairs on all sides, and the giant that may grow round it lies the same way.
  amphitheatre: 0,
  conduit: 0,
  farm: 0,
  beans: 0,
};
/** These look to the water. */
const ON_THE_BANK: Kind[] = ['landing', 'quay', 'pump', 'goldWasher'];
/** The name of the picture, where it is not the name of the building. */
const NAMES: Partial<Record<Kind, string>> = {
  ironworks: 'ironyard',
  pigs: 'pighut',
  sheep: 'fold',
  goldWasher: 'goldyard',
  patron: 'domus',
  ...PRESS_NAMES,
};
/** The site of the town house looks the same from opposite sides. */
const TOWN_HOUSE_SITE = 'domussite';
/** Public buildings in a Fine place, see art/beauty.py. */
const FINE: Partial<Record<Kind, string>> = {
  well: 'wellfine',
  fountain: 'fountainfine',
  watch: 'watchfine',
  shrine: 'shrinefine',
};
/** Workshops with shelves: the second picture has none of its goods. */
const WITH_SHELVES: Kind[] = ['kiln', 'bakery', 'weaver'];
/** Shops with shutters: the second picture is shut. */
const WITH_SHUTTERS: Kind[] = ['food', 'goods'];
const IS_SHUT: State[] = ['nobody', 'paused', 'cutOff', 'burns'];
/** What lies on the picture of a workplace in one of its states: see art/town.py. */
const LAYERS: Partial<Record<Kind, Partial<Record<State, string>>>> = {
  // The cloth lies over the wheel.
  kiln: { works: 'kiln_fire', paused: 'kiln_cover' },
  bakery: { works: 'bakery_fire' },
  brickyard: { paused: 'brickyard_cover' },
  // With wine and oil in the house the shutters open.
  patron: { works: 'domus_open' },
};
export const layerOf = (kind: Kind, state: State) => LAYERS[kind]?.[state];
/** A fire that burns while there is work: so many pictures, and milliseconds of each. */
const FIRES: Partial<Record<Kind, { pictures: number; time: number }>> = {
  brickyard: { pictures: 3, time: 180 },
  camp: { pictures: 3, time: 180 },
};
export function firesOf({ kind, site }: Bld, state: State): MovingLayer[] {
  const fire = FIRES[kind];
  return fire && !site && state === 'works'
    ? [{ ...fire, name: `${kind}_fire`, variant: 0, onFloor: true }]
    : [];
}
/** In the heat after the harvest the stubble is dry and cracked. The first rain of autumn closes the ground. */
const DRY_MONTHS = [8, 9];
export function fieldLayer(t: Town, name: string) {
  const { month } = today(t);
  if (name.startsWith('farm_4') && DRY_MONTHS.includes(month)) return 'farm_dry';
}
/** Somebody is at work in the picture itself: milliseconds of each of the six pictures. */
export const WORK_INSIDE: Partial<Record<Kind, number>> = {
  kiln: 160,
  bakery: 180,
  weaver: 220,
  brewhouse: 210,
  mint: 205,
  clerks: 420,
  brickyard: 260,
  camp: 420,
  // Only the fire. The people stand beside it: see posts.ts.
  goldWasher: 190,
};
/** The pictures of the work, where they do not have the name of the building. */
export const WORK_NAMES: Partial<Record<Kind, string>> = { goldWasher: 'goldfire' };
/** These do not rest after some movements: so many pictures follow each other without an end. Four people work together at
 * the mint, and one of them walks. */
export const WORK_LOOPS: Partial<Record<Kind, number>> = { mint: 12, goldWasher: 4 };
/** From behind a wall hides the baker and the weaver. While they work, something at the back says so: how many pictures it
 * has, and milliseconds of each. */
export const WORK_BEHIND: Partial<Record<Kind, { pictures: number; time: number }>> = {
  bakery: { pictures: 2, time: 3400 },
  weaver: { pictures: 3, time: 1300 },
};

/** Enough to draw a building that may not exist yet. */
export type Drawable = { kind: Kind; x: number; y: number } & Partial<Bld>;

/** In the hand a port looks as what this map can have, also over a river that is too narrow for it. */
const isRiverForm = (t: Town, b: Drawable) =>
  b.kind === 'port' && (b.id === undefined ? !hasWideWater(t.map) : isWharf(t, b));

/** A front door looks to a street, and keeps that street as long as it exists. */
function frontOf(v: View, t: Town, b: Drawable) {
  // Nobody goes through the door of a yard, and from two sides its roof hides the great block.
  if (b.kind === 'quarry' && !b.site && hasPits(t)) return 0;
  if (needsShore(b.kind)) return shoreSide(t, b) ?? 0;
  if (b.kind === 'theatre') return theatreSide(b.theatre?.back ?? theatreBack(t.map, b.x, b.y) ?? 'arches');
  // One that is longer than wide was placed with its front to this side.
  if (isOblong(b.kind)) return b.front ?? 0;
  if (b.kind === 'weir') return weirSide(t, b);
  const fixed = FIXED_FRONT[b.kind];
  if (fixed !== undefined) return fixed;
  const level = t.map.height[tileAt(t, b.x, b.y)];
  const isStreet = (tile: number) => !!t.state.roads[tile] && Math.abs(t.map.height[tile] - level) <= 1;
  const isDeep = (tile: number) => DEEP.includes(t.map.terrain[tile]);
  const sides = countSides(t, b, ON_THE_BANK.includes(b.kind) ? isDeep : isStreet);
  // On a slope the stairs go down to the low side, also when the street comes from above.
  if (isGreat(b.kind) && isOnSlope(t.map, b)) {
    const low = lowSides(t.map, b);
    sides.forEach((count, side) => {
      sides[side] = low.includes(side) ? count + 1 : 0;
    });
  }
  const old = b.id === undefined ? undefined : v.fronts.get(b.id);
  if (old !== undefined && sides[old]) return old;
  const best = sides.indexOf(Math.max(...sides));
  if (b.id !== undefined) v.fronts.set(b.id, best);
  return best;
}
/** The wheel stands with its front half in the river and its back on the bank, so its picture lies one tile before its own
 * ground, at the height of the water. Its boards are then one level higher. */
export function placeOfWheel(v: View, t: Town, b: Drawable) {
  const { size } = BUILDINGS.pump;
  const [dx, dy] = SIDES[frontOf(v, t, b)];
  const own = t.map.height[tileAt(t, b.x, b.y)];
  const levels: number[] = [];
  for (let k = 0; k < size; k++) {
    const x = dx ? b.x + (dx > 0 ? size : -1) : b.x + k;
    const y = dy ? b.y + (dy > 0 ? size : -1) : b.y + k;
    if (inside(t, x, y) && DEEP.includes(t.map.terrain[tileAt(t, x, y)]))
      levels.push(t.map.height[tileAt(t, x, y)]);
  }
  const level = levels.length ? Math.max(own - 1, ...levels) : own - 1;
  return { x: b.x + size / 2 + dx, y: b.y + size / 2 + dy, level };
}
/** How many tiles of this kind lie along each side. */
function countSides(t: Town, b: Drawable, fits: (tile: number) => boolean) {
  const [wide, deep] = sidesOf(b);
  return SIDES.map(([dx, dy]) => {
    let count = 0;
    for (let k = 0; k < (dx ? deep : wide); k++) {
      const x = dx ? b.x + (dx > 0 ? wide : -1) : b.x + k;
      const y = dy ? b.y + (dy > 0 ? deep : -1) : b.y + k;
      if (inside(t, x, y) && fits(tileAt(t, x, y))) count++;
    }
    return count;
  });
}

/** The first two parts of the name: what it is, and its floors or its stage. */
function look(t: Town, b: Drawable, state: State): [name: string, floors: number] {
  const { size } = BUILDINGS[b.kind];
  const { work } = b;
  const hall = hallNameOf(b);
  if (hall) return hall;
  if (b.kind === 'quarry' && !b.site)
    return hasPits(t) ? [YARD_NAME, 1] : [QUARRY_NAME, quarryNameOf(t, b)[0]];
  if (b.kind === 'theatre') return [THEATRE_NAME, theatreNameOf(t, b)[0]];
  if (b.kind === 'temple') {
    if (b.site || !work?.done) return ['templew', 1];
    return work.running ? ['templew', work.done + 1] : ['temple', work.done];
  }
  if (isGod(b.kind)) return godLook(b, b.id === undefined);
  const water = waterLook(b, b.id === undefined, isRiverForm(t, b));
  if (water) return water;
  // In water and on wet sand nobody lays out a building site.
  const shore = b.site && !IN_WATER.includes(b.kind) ? undefined : shoreStage(t, b, b.id === undefined);
  if (shore) return [b.kind, shore];
  // Ruin, channel under work, wet channel, tower in scaffolding, ready.
  if (b.kind === 'conduit')
    return ['conduit', Math.min(5, 1 + 2 * (work?.done ?? 0) + (work?.running ? 1 : 0))];
  if (b.kind === 'patron') return b.site ? [TOWN_HOUSE_SITE, siteStage(b as Bld) + 1] : [NAMES.patron!, 1];
  if (b.kind === 'elite') return b.site ? [ELITE_SITE, siteStage(b as Bld) + 1] : eliteLook(b);
  const ownSite = b.site ? warSite(b.kind, siteStage(b as Bld)) : undefined;
  if (ownSite) return ownSite;
  if (isGreat(b.kind)) return greatLook(b);
  if (b.site) return [`site${size}`, siteStage(b as Bld) + 1];
  if (b.kind === 'family') return ['family', familyStage(t)];
  if (b.kind === 'farm') return wheatLook(t, b);
  if (b.kind === 'farmhouse') return ['farmhouse', EMPTY_YARD.includes(state) ? 2 : isCold(t) ? 3 : 1];
  if (b.kind === 'pump') return ['treadpump', state === 'works' && b.id !== undefined ? 2 : 1];
  if (b.kind === 'plot') return homeLook(t, b);
  const fine = FINE[b.kind];
  if (fine && b.id !== undefined && pictureLevel(t, b as Bld)) return [fine, 1];
  return [NAMES[b.kind] ?? b.kind, stageOf(t, b, state)];
}
/** The pictures of a finished building, from 1 on. */
function stageOf(t: Town, b: Drawable, state: State): number {
  if (WITH_SHELVES.includes(b.kind)) return state === 'waits' ? 2 : 1;
  // In the hand of the player it is at work. Later it is cold for most of its life.
  if (b.kind === 'mint') return b.id === undefined || state === 'works' ? 1 : 2;
  if (WITH_SHUTTERS.includes(b.kind)) return IS_SHUT.includes(state) ? 2 : 1;
  if (b.id === undefined) return 1;
  // In winter the rows are gone, and straw lies over the clay.
  if (b.kind === 'brickyard') return BRICKS.months.includes(today(t).month) ? 1 : 2;
  if (b.kind === 'camp') return hasItsPeople(state) ? 2 : 1;
  if (b.kind in PRESS_NAMES) return pressStage(t, b as Bld);
  if (b.kind === 'beans') return beanStage(t, b as Bld);
  if (b.kind === 'landing') return 1 + boatsAshore(t, b as Bld);
  if (b.kind === 'quay') return quayStage(b as Bld);
  if (b.kind === 'slip') return burnsPitch(b as Bld) ? 2 : 1;
  if (b.kind === 'ironworks') return state === 'works' ? 2 : 1;
  return 1;
}
/** Which heap of silver lies on the planks of a quay: 1 to 3, or 0. */
export const silverOnQuay = ({ kind, site, stock }: Bld) =>
  kind === 'quay' && !site && stock.silver ? Math.min(3, Math.ceil(stock.silver / LOAD)) : 0;
/** Empty, then a little, half and full of goods. */
function quayStage({ stock }: Bld) {
  // The box of silver lies on the planks by itself: see silverOnQuay().
  const units = Object.values(stock).reduce((sum, n) => sum + n, 0) - (stock.silver ?? 0);
  return units ? 2 + Math.min(2, Math.max(0, Math.floor((units - LOAD / 2) / (BARGE / 3)))) : 1;
}

function homeLook(t: Town, b: Drawable): [name: string, floors: number] {
  if (!b.live) {
    const isComing = b.id && t.state.walkers.some((w) => w.job === 'mover' && w.bld === b.id);
    return [isComing ? 'arrive' : 'plot', 1];
  }
  const quality = b.q ?? 0;
  const floors = Math.min(quality + 1, HANDSOME_HOUSE.floors, Math.max(1, b.floors ?? 1));
  if (b.change) return ['homesite', floors];
  const isSettled = SETTLED_QUALITIES.includes(quality) && (b.calm ?? 0) >= SETTLE_MONTHS;
  return [`home${quality}${isSettled ? 's' : ''}`, floors];
}

/** Soil in winter and in March, sprouts, green rows, high wheat, ripe wheat, a half cut field, and stubble. */
function wheatLook(t: Town, { crop }: Drawable): [name: string, stage: number] {
  const { month } = today(t);
  if (month < 4 || month > 11 || !crop?.grown) return ['farm', 1];
  if (month > 7) return ['farm', 4];
  if (month < 6) {
    if (crop.grown < 0.5) return ['wheat', 1];
    return crop.grown < 0.8 ? ['farm', 2] : ['wheat', 2];
  }
  if (crop.cut >= 0.97) return ['farm', 4];
  return crop.cut > 0.2 ? ['wheat', 3] : ['farm', 3];
}

/** Two sowings: one is ripe in May and the other in October. 1 = soil, 2 = green, 3 = ripe, 4 = picked. */
const BEANS = [1, 1, 2, 2, 3, 4, 2, 2, 2, 3, 4, 1];
/** With less work than this nothing comes up. */
const NO_CROP = 0.25;
function beanStage(t: Town, b: Bld) {
  const { month, part } = today(t);
  if (workedPart(t, b) < NO_CROP) return 1;
  const stage = BEANS[month - 1];
  return stage === 3 && part > 0.6 ? 4 : stage;
}

/** "state" is only for a building that stands in the town. */
export function spriteName(v: View, t: Town, b: Drawable, state: State = 'works') {
  // Only the plot is here. What stands on it goes as high as its spring, see aqueducts.ts.
  if (b.kind === 'aqueduct') return 'aqtower_4_0_0';
  const [name, floors] = look(t, b, state);
  const isOfRock = name === QUARRY_NAME || name === YARD_NAME;
  const variant = isOfRock
    ? quarryNameOf(t, b)[1]
    : name === THEATRE_NAME
      ? theatreNameOf(t, b)[1]
      : name.startsWith('gw-')
        ? greatVariant(t, b, v.turn)
        : variantOf(name, b);
  // A sundial has one picture, for its shadow. An oval looks the same after half a turn, so its people and its cranes stand as in that picture.
  const side = isGreat(b.kind) ? sideOf(v, t, b) % tableOf(b.kind).sides : sideOf(v, t, b);
  return `${name}_${floors}_${variant}_${name === TOWN_HOUSE_SITE || isWarSite(name) ? side % 2 : godSide(`${name}_`, side)}`;
}
/** The way it looks in the picture, from 0 to 3. */
export const sideOf = (v: View, t: Town, b: Drawable) => (frontOf(v, t, b) + v.turn) % 4;

function variantOf(name: string, b: Drawable) {
  if (/^home\d/.test(name)) return lookOfHome(b).shape;
  // The next landing on the same bank has its baskets on the other side, and another fisher.
  return name === 'landing' ? landingKind(b) : tileHash(b.x, b.y) % (VARIANTS[name] ?? 1);
}
/** Tiles along the bank for one kind. */
const ONE_LANDING = 4;
export const landingKind = ({ x, y }: Drawable) => Math.floor((x + y) / ONE_LANDING) % 2;

/** Pictures with scaffolding or pegs: when one of these goes, some dust stays for a moment. */
export const isBuildingSite = (name: string) =>
  /^(site\d|hallsite|homesite|domussite|shieldsite|smithysite|armourysite|drillsite|surgeonsite|horsesite|signalsite|enginesite|templew|godsite\d)_|^conduit_[24]_/.test(
    name,
  );

// ---------- work ----------
/** It stands ready and cannot work, or no street joins it to the gate, so it gets a sign. Not before somebody lives here: then
 * nothing works yet. */
export const isStuck = (t: Town, b: Bld) =>
  !b.site &&
  !b.paused &&
  (!b.work || b.work.running) &&
  hasPeople(t) &&
  (!!trouble(t, b) || waitOf(t, b).why === 'gate');

/** The heaps beside a workshop. One size for each good, from 1 to 3. What lies in a store or on a quay is a part of the
 * building. */
export function heapsOf(b: Bld): { good: Good; size: number }[] {
  if (
    b.site ||
    b.crop ||
    b.kind === 'quay' ||
    b.kind === 'quarry' ||
    isOpenHall(b.kind) ||
    BUILDINGS[b.kind].size < 2
  )
    return [];
  return Object.entries(ROOM[b.kind] ?? {}).flatMap(([good, room]) => {
    const share = (b.stock[good as Good] ?? 0) / room;
    return share > 0 ? [{ good: good as Good, size: share > 0.66 ? 3 : share > 0.33 ? 2 : 1 }] : [];
  });
}

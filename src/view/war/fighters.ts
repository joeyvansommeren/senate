// The men of a fight. The rules know a band, its middle and how many stand. Here each man has his place in the row, and goes there on his
// own feet: so a gap closes from behind, and a quarter turn takes a moment. While a fight is on nobody else is drawn, see LIMITS.
import { BEAT, FINE, LIMITS } from '../../data/war/rules';
import { BAND, UNITS, type Unit } from '../../data/war/units';
import { WALL_GROUND } from '../../data/war/walls';
import { neighbours, xyOf } from '../../sim/ground';
import type { Town } from '../../sim/town';
import { isGrown } from '../../sim/trees';
import { fightOf, hasBegun } from '../../sim/war/battle';
import { landOf } from '../../sim/war/field';
import {
  AHEAD,
  between,
  type Fight,
  type FightBand,
  filesOf,
  homeward,
  type Look,
  landsOf,
  lookTo,
  moodOf,
  nearestFoe,
  opposite,
} from '../../sim/war/fight';
import { heldGoal } from '../../sim/war/raids';
import { isInside, meetsWall } from '../../sim/war/walls';
import { hasArt } from '../art';
import { depthOf, headingTo, project } from '../camera';
import { smokeOfPot } from '../effects';
import { surfaceAt } from '../height';
import { chance, endLife, forgetCreatures, place } from '../life';
import { isFlat } from '../plans';
import type { View } from '../view';
import { drawEngine, drawLadders, type EnginePicture } from './engines';
import { holdsWall, placeOnWall } from './onWall';
import { forgetShields, showShield } from './shields';
import { shownOf } from './shown';
import { heapAt, onWalk, WALK } from './walls';
import { drawShip, type ShipPicture } from './warShips';

interface Man {
  x: number;
  y: number;
  /** Tiles that he went, for his feet. */
  way: number;
  look: Look;
  /** Pixels of the ground below him. */
  up?: number;
  /** One spear man in two has one. */
  hasHelmet: boolean;
  /** What makes one soldier another man than his neighbour: his years, a rolled cloak, or all that he owns. */
  wears?: string;
  /** He fell at this moment of the clock. */
  hurt?: number;
  /** His horse goes home without him: tiles from where he fell. */
  horse?: number;
  /** His shield is up since then. */
  covers?: number;
}
export interface WarPicture {
  /** Beside the seed of the fight: another fight has other men. */
  seed: number;
  men: Map<string, Man>;
  /** The moment of the clock at which each band began to throw. */
  throws: Map<number, number>;
  engines: Map<number, EnginePicture>;
  /** By the tile of the ground. "fell": the moment at which they were pushed off. */
  ladders: Map<number, { fell?: number }>;
  ships: Map<number, ShipPicture>;
}
export const newWarPicture = (): WarPicture => ({
  seed: -1,
  men: new Map(),
  throws: new Map(),
  engines: new Map(),
  ladders: new Map(),
  ships: new Map(),
});

/** Files of the line, and tiles from one man to the next one and from row to row. */
const FILES = 8;
const [BESIDE, BEHIND] = [0.52, 0.68];
/** Tiles that a man stands beside his exact place, so that a line is made of people. Only in the picture. */
const [LOOSE_ASIDE, LOOSE_AHEAD] = [0.09, 0.13];
/** Tiles for the eight pictures of his feet: behind a shield, on his way, and at a run. */
const [GUARDED, WALKED, RUN] = [0.4, 1, 1.5];
/** The last tiles before two lines meet they run. */
const CHARGE = 3.4;
/** Tiles in a second: on his way to his place, and home. */
const [WALKS, RUNS] = [1.9, 3.2];
/** Pixels in a second, up and down. */
const CLIMBS = 60;
/** So many times as fast they go to the place where he puts them. */
const PLACED = 3;
/** Milliseconds: he sits and holds his arm. Then two of his neighbours carry him home, whoever he is. */
const SITS = 7000;
/** Milliseconds of each picture in which a rider falls with his horse in its canter. */
const FALLS_OFF = 110;
const CARRIES = 1.1;
/** Milliseconds of a picture, and how many there are: see art/README.md. */
const ACTS = {
  stand: [900, 4],
  ready: [500, 2],
  strike: [130, 6],
  chop: [130, 6],
  parry: [140, 4],
  cover: [90, 4],
  fall: [180, 4],
  pot: [260, 4],
} as const;
/** Behind the shield: he rests, looks out, takes a blow, and sets his shoulder to it. */
const HOLDS = [1400, 700, 200, 400];
const HOLD = HOLDS.reduce((sum, time) => sum + time, 0);
/** In this picture of a blow the man opposite has to have his shield up. */
const LANDS = 3;
/** After a stroke he waits. So the front row never moves in step. */
const PAUSE = 1300;
/** Riders: how many beside each other, tiles from one to the next and from row to row, tiles of eight pictures at a walk and at a canter,
 * tiles in a second to their place, and from so near on they canter. */
const HORSE = { files: 4, beside: 1, behind: 1.5, walked: 0.7, canter: 1.5, pace: 3.6, from: 9 };
/** Milliseconds from one throw to the next, with the six pictures of it. What flies leaves the hand after the third. */
const THROWS: Partial<Record<Unit, number>> = {
  slinger: 3100,
  roadslinger: 3400,
  peltast: 4200,
  archer: 4600,
};
/** The last one throws so long after the first one, as a part of that time. */
const TOGETHER = 0.3;
const THROW = [160, 6] as const;
export const LEAVES_HAND = 3 * THROW[0];
/** Milliseconds since this man began his throw, if his band throws now. Each has his own moment. */
export function throwOf(v: View, band: FightBand, key: number): number | undefined {
  const all = THROWS[band.unit];
  const began = v.war.throws.get(Math.floor(key / BAND));
  if (!all || band.aim === undefined || began === undefined) return undefined;
  // Nearly together, so that one sees a volley and not a drizzle.
  const at = v.life.clock - began - chance(key, 37) * TOGETHER * all;
  return at < 0 ? undefined : at % all;
}
/** Which men stand for a unit. */
const BODIES: Partial<Record<Unit, string[]>> = {
  levy: ['levy', 'levyB', 'levyC'],
  spearman: ['spearman'],
  slinger: ['slinger'],
  peltast: ['peltast'],
  archer: ['archer'],
  rider: ['rider'],
  roadman: ['roadman', 'roadmanB', 'roadmanC'],
  roadslinger: ['roadslinger', 'roadslingerB'],
  roadrider: ['roadrider', 'roadriderB'],
  unpaid: ['soldier', 'soldierB', 'soldierC'],
  // Only the first one has a shield for a sign.
  veteran: ['soldier'],
  valleyman: ['valleyman'],
  // Who runs from an engine.
  ballista: ['levy', 'levyB', 'levyC'],
  ram: ['roadman', 'roadmanB', 'roadmanC'],
  onager: ['roadmanB', 'roadman', 'roadmanC'],
};

/** His place in the row, in tiles from the middle: to the right, and ahead. */
function placeInRow(
  i: number,
  men: number,
  most: number,
  isTight: boolean,
  rides?: boolean,
): [right: number, ahead: number] {
  if (rides) {
    const files = Math.min(HORSE.files, Math.max(1, Math.floor(most / 2)), men);
    const [file, row] = [i % files, Math.floor(i / files)];
    const inRow = Math.min(files, men - row * files);
    return [(file - (inRow - 1) / 2) * HORSE.beside, 0.1 - row * HORSE.behind];
  }
  // In a street they stand two by two, or four by four, and the rows behind are longer.
  const files = Math.min(most, most < FILES ? men : Math.ceil(men / 2));
  const [file, row] = [i % files, Math.floor(i / files)];
  const inRow = Math.min(files, men - row * files);
  const [beside, behind] = isTight ? [0.42, 0.5] : [BESIDE, BEHIND];
  return [(file - (inRow - 1) / 2) * beside, 0.25 - row * behind];
}
const onMap = (x: number, y: number, look: Look, right: number, ahead: number): [number, number] => {
  const [ax, ay] = AHEAD[look];
  return [x - ay * right + ax * ahead, y + ax * right + ay * ahead];
};

/** The blow that this man strikes at this moment, or how long he still waits for it. Each has his own time, so no row moves in step. */
function blowOf(v: View, band: FightBand, key: number): { act: 'strike' | 'chop'; at: number } | undefined {
  const [time, pictures] = ACTS.strike;
  const all = time * pictures + PAUSE * (band.shields ? 2.5 : 1) * (0.6 + chance(key, 3));
  const clock = v.life.clock + chance(key, 5) * all;
  const at = clock % all;
  if (at >= time * pictures) return undefined;
  return { act: chance(key, 13 + (Math.floor(clock / all) % 64)) < 0.45 ? 'chop' : 'strike', at };
}
interface Place {
  /** His number among all men of the fight, and among those of his band. */
  key: number;
  n: number;
  files: number;
  isSign: boolean;
}
function actOf(v: View, f: Fight, band: FightBand, man: Man, { key, n, files, isSign }: Place): string {
  const { clock } = v.life;
  const isBusy = band.doing === 'fights' || band.doing === 'breaks';
  const thrown = throwOf(v, band, key);
  if (thrown !== undefined && thrown < THROW[0] * THROW[1] && !isSign)
    return `throw_${Math.floor(thrown / THROW[0])}`;
  if (!band.shields) delete man.covers;
  else man.covers ??= clock;
  if (isBusy && n < files && !isSign) {
    const own = blowOf(v, band, key);
    if (own) return `${own.act}_${Math.floor(own.at / ACTS.strike[0])}`;
    // The man opposite: the lines look at each other, so his left is my right.
    const foe = band.foe === undefined ? undefined : f.bands[band.foe];
    const across = foe ? Math.min(FILES, Math.ceil(foe.men / 2)) - 1 - n : -1;
    const his =
      foe?.doing === 'fights' && across >= 0 ? blowOf(v, foe, band.foe! * BAND + across) : undefined;
    const since = his ? his.at - LANDS * ACTS.strike[0] : -1;
    const [time, pictures] = ACTS.parry;
    if (since >= 0 && !band.shields) return `parry_${Math.min(pictures - 1, Math.floor(since / time))}`;
  }
  if (man.covers !== undefined) {
    const [time, pictures] = ACTS.cover;
    const up = clock - man.covers;
    if (up < time * pictures) return `cover_${Math.floor(up / time)}`;
    let at = (clock * (0.85 + 0.3 * chance(key, 17)) + chance(key, 7) * HOLD) % HOLD;
    let picture = 0;
    while (at >= HOLDS[picture]) at -= HOLDS[picture++];
    return `hold_${picture}`;
  }
  if (isBusy && n >= files) {
    // The second row has work too: stones and points come over, and now and then one of them stretches to see.
    const all = 3600 + 3200 * chance(key, 19);
    const at = (clock + chance(key, 5) * all) % all;
    const [time, pictures] = ACTS.parry;
    if (at < time * pictures) return `parry_${Math.floor(at / time)}`;
    if (at > all - 900) return 'stand_0';
  }
  const isIdle = band.side === 1 && band.doing === 'stands';
  const act = isBusy || (f.beat > 0 && !isIdle) ? 'ready' : 'stand';
  const [time, pictures] = ACTS[act];
  return `${act}_${Math.floor(clock / time + chance(key, 7) * pictures) % pictures}`;
}
/** Not everybody has each movement. Then he does what is nearest to it, and for that the same is true. */
const ELSE: Record<string, string> = {
  chop: 'strike',
  // Who has a sling, a bow or a horse swings his arm.
  strike: 'throw',
  parry: 'ready',
  ready: 'stand',
  hold: 'cover',
  cover: 'ready',
  yield: '',
  guard: '',
  run: '',
  fall: 'hurt',
};
const FRAMES: Record<string, number> = {
  strike: 6,
  throw: 6,
  ready: 2,
  stand: 4,
};
function drawnAs(who: string, act: string): string {
  const [name, frame = '0'] = act.split('_');
  if (!(name in ELSE) || hasArt(`P${who}_${act}_0`)) return act;
  const other = ELSE[name];
  if (!other) return frame;
  if (other === 'hurt') return 'hurt_0';
  // Without a shield the cover has two pictures.
  if (other === 'cover')
    return hasArt(`P${who}_cover_3_0`)
      ? 'cover_3'
      : drawnAs(who, hasArt(`P${who}_cover_1_0`) ? 'cover_1' : 'ready_0');
  return drawnAs(who, `${other}_${Number(frame) % FRAMES[other]}`);
}

/** Which of the eight pictures of his feet: it follows the ground, so nobody slides. */
const feet = (man: Man, tiles: number) => `${Math.floor((man.way / tiles) * 8) % 8}`;
/** The man, his shield in the colours of his band, and what he wears over both. "act" is empty while he walks. */
function show(v: View, t: Town, key: string, man: Man, who: string, act: string, sign?: number, alpha = 1) {
  const isOurs = sign !== undefined;
  const side = headingTo(v, ...AHEAD[man.look]);
  const picture = `${drawnAs(who, act || feet(man, who.endsWith('rider') || who === 'roadriderB' ? HORSE.walked : WALKED))}_${side}`;
  // He climbs a bank, and does not jump up it.
  const walk = isOurs && t.state.freePlay?.war?.fight?.walls ? onWalk(t, man.x, man.y) : 0;
  const ground =
    surfaceAt(t, man.x, man.y) +
    (walk || (t.state.freePlay?.war?.fight?.walls ? heapAt(t, man.x, man.y) : 0));
  const climb = (CLIMBS * v.life.passed) / 1000;
  man.up = man.up === undefined ? ground : man.up + Math.max(-climb, Math.min(climb, ground - man.up));
  const spot = { x: man.x, y: man.y, up: man.up, alpha };
  place(v, t, key, `P${who}_${picture}`, spot);
  if (walk) standBehindCrest(v, t, key, man, walk < WALK);
  if (who === 'valleyman') over(v, t, `${key} shield`, `Pshield_valleyman_${picture}`, spot, 1);
  const isSoldier = who.startsWith('soldier');
  if (isSoldier && sign === undefined) {
    // Their shields have no colour and no sign any more, and one in three was there for all of the ten years.
    over(v, t, `${key} shield`, `Pshield_${who}_${picture}`, spot, 1);
    // The packs of the other two are not in every movement, and would come and go.
    const wears = who === 'soldier' ? man.wears : who === 'soldierB' ? 'roll' : undefined;
    if (wears) over(v, t, `${key} wears`, `P${wears}_${who}_${picture}`, spot, 2);
    return;
  }
  if (sign === undefined) {
    return;
  }
  const shield = `Pshield_${who}_${picture}`;
  over(v, t, `${key} shield`, shield, spot, 1);
  const body = v.life.creatures.get(`${key} shield`)?.body;
  if (body) showShield(body, shield, sign);
  if (isSoldier) over(v, t, `${key} old`, `Pold_${who}_${picture}`, spot, 2);
  if (who === 'spearman' && man.hasHelmet) over(v, t, `${key} helmet`, `Phelm_spearman_${picture}`, spot, 2);
}
/** On the walk he stands between the wall below him and its breast wall. */
function standBehindCrest(v: View, t: Town, key: string, man: Man, isFence: boolean) {
  const one = v.life.creatures.get(key);
  if (!one) return;
  const [x, y] = [Math.floor(man.x) + 0.5, Math.floor(man.y) + 0.5];
  const middle = depthOf(v, t, x, y);
  // The stakes are one picture with their bank. Seen from outside they stand before him.
  const side = headingTo(v, ...AHEAD[t.state.freePlay!.war!.fight!.ours]);
  const isBehind = isFence && (side === 0 || side === 3);
  one.body.zIndex = middle + (isBehind ? -0.1 : 0.1) + 0.08 * (depthOf(v, t, man.x, man.y) - middle);
}
/** Nothing else comes between a man and what he carries. */
const LAYER = 0.002;
const WEARS = ['old', 'roll', 'pack', 'old', undefined, 'roll'];
function over(v: View, t: Town, key: string, pose: string, spot: Parameters<typeof place>[4], layer: number) {
  if (!hasArt(pose)) return;
  place(v, t, key, pose, spot);
  const one = v.life.creatures.get(key);
  if (one) one.body.zIndex += layer * LAYER;
}

/** Everybody who stands, walks, fights, sits or runs. */
export function drawFight(v: View, t: Town, part: number): boolean {
  const f = fightOf(t);
  if (!f) {
    // One picture later nobody holds a shield any more, and their sheets leave the card.
    if (v.war.men.size || v.war.ships.size) v.war = newWarPicture();
    else if (!v.isPhoto) forgetShields();
    return false;
  }
  if (isFlat(v)) {
    forgetCreatures(v.life);
    return true;
  }
  if (v.war.seed !== f.seed) v.war = { ...newWarPicture(), seed: f.seed };
  // Before it begins the player puts his men down, and they walk there while the clock still stands.
  const time = hasBegun(f)
    ? v.life.isStill
      ? 0
      : (v.life.passed / 1000) * Math.max(1, v.speed)
    : (PLACED * v.life.passed) / 1000;
  const lands = landsOf(f, landOf(t, f));
  const shown = shownOf(f.bands);
  f.bands.forEach((band, i) => {
    if (band.aim === undefined) v.war.throws.delete(i);
    else if (!v.war.throws.has(i)) v.war.throws.set(i, v.life.clock);
    if (UNITS[band.unit].sails) {
      const share = Math.min(1, (f.tick + part) / BEAT);
      const at = (was: number, now: number) => (was + (now - was) * share) / FINE;
      drawShip(v, t, f, band, i, [at(band.wasX, band.x), at(band.wasY, band.y)], time);
      return;
    }
    const began = shown[i];
    // A thinner band loses its men as fast as the whole one.
    const seen =
      began === band.began ? band : { ...band, began, men: Math.ceil((band.men * began) / band.began) };
    for (let n = 0; n < began; n++) drawMan(v, t, f, seen, i, n, part, time, filesOf(lands[band.side], band));
  });
  drawLadders(v, t, f);
  endLife(v);
  return true;
}

function drawMan(
  v: View,
  t: Town,
  f: Fight,
  band: FightBand,
  i: number,
  n: number,
  part: number,
  time: number,
  most: number,
) {
  const key = `fight ${i} ${n}`;
  const number = i * BAND + n;
  const { men } = v.war;
  // The one who carries the sign stands in the middle of the first row, and somebody always takes it up.
  const { rides, engine } = UNITS[band.unit];
  const isSign = band.side === 0 && n === 3 && !rides && !engine;
  const share = Math.min(1, (f.tick + part) / BEAT);
  const x = (band.wasX + (band.x - band.wasX) * share) / FINE;
  const y = (band.wasY + (band.y - band.wasY) * share) / FINE;
  /** The first ones still stand. Who fell last sits at the end of the list. */
  const isUp = n < band.men;
  if (engine) {
    const at = n ? v.war.engines.get(i) : drawEngine(v, t, f, band, i, x, y);
    // The crew is in the picture of the engine. Here one only knows where each of them is when he falls or runs.
    if (at && isUp && band.doing !== 'home') {
      const [ax, ay] = [0.35 * (n % 2 ? 1 : -1), 0.3 * (Math.floor(n / 2) - 1)];
      men.set(key, { x: at.x + ax, y: at.y + ay, way: chance(number), look: band.look, hasHelmet: false });
      return;
    }
  }
  let man = men.get(key);
  if (!man) {
    // When a town opens in the middle of its fight, who fell before is with the surgeon already.
    if (!isUp || band.doing === 'home') return;
    const [px, py] =
      holdsWall(f, band) && !engine
        ? placeOnWall(t, f, i, n)
        : onMap(x, y, band.look, ...placeInRow(n, band.men, most, !!band.shields, rides));
    man = {
      x: px,
      y: py,
      way: chance(number),
      look: band.look,
      hasHelmet: number % 2 === 0,
      wears: WEARS[Math.floor(chance(number, 41) * WEARS.length)],
    };
    men.set(key, man);
  }
  // A figure that is not in the sheet yet leaves its place to the others.
  const bodies = BODIES[band.unit]!.filter((name, k) => !k || hasArt(`P${name}_0_0`));
  const who = isSign ? 'signman' : bodies[number % bodies.length];
  const sign = band.side === 0 ? signOf(t, band) : undefined;
  const [hx, hy] = homeward(f, band.side);
  /** Tiles beyond the edge of the field. There he fades. */
  const gone = Math.max(f.x - man.x, man.x - f.x - f.wide, f.y - man.y, man.y - f.y - f.deep);
  const alphaNow = Math.max(0, Math.min(1, (LEAVES - gone) / 2));
  const homeLook = (AHEAD_OF.get(`${hx} ${hy}`) ?? man.look) as Look;
  if (!isUp) {
    man.hurt ??= v.life.clock;
    const since = v.life.clock - man.hurt;
    // With his own pictures he comes down from the horse, and only then it runs off.
    const isMounted = rides && since < FALLS_OFF * 4;
    if (rides && !isMounted) horseGoes(v, t, key, man, homeLook, time, who);
    if (rides && since < SITS) {
      const lies = Math.floor((since - FALLS_OFF * 4) / 200);
      const act = isMounted ? `fall_${Math.floor(since / FALLS_OFF)}` : lies < 3 ? `down_${lies}` : 'hurt_0';
      show(v, t, key, man, who, act, sign);
      return;
    }
    if (since < SITS) {
      const [time, pictures] = ACTS.fall;
      const down = Math.floor((v.life.clock - man.hurt) / time);
      show(v, t, key, man, isSign ? bodies[0] : who, down < pictures ? `fall_${down}` : 'hurt_0', sign);
      return;
    }
    if (gone > LEAVES) return;
    man.way += CARRIES * time;
    man.x += hx * CARRIES * time;
    man.y += hy * CARRIES * time;
    man.look = homeLook;
    show(v, t, key, man, 'carry', '', undefined, alphaNow);
    return;
  }
  if (band.doing === 'home') {
    // In ones and twos, each at his own pace.
    const pace = (band.ran ? RUNS : WALKS) * (0.75 + 0.5 * chance(number, 9));
    const waits = chance(number, 11) * 0.8;
    man.way += pace * time;
    man.x += hx * pace * time * (man.way > waits ? 1 : 0);
    man.y += hy * pace * time * (man.way > waits ? 1 : 0);
    if (gone > LEAVES) return;
    man.look = homeLook;
    show(
      v,
      t,
      key,
      man,
      who,
      band.ran ? `${rides ? 'canter' : 'run'}_${feet(man, RUN)}` : '',
      sign,
      alphaNow,
    );
    return;
  }
  const [right, rowAhead] = placeInRow(n, band.men, most, !!band.shields, rides);
  // Who waits while the others work stands as he likes: he steps out of the row, and looks about.
  const isIdle = band.side === 1 && band.doing === 'stands' && f.beat > 0 && !rides;
  const slack = isIdle ? 3.4 : 1;
  const isHolding = holdsWall(f, band) && !engine;
  const ahead = rowAhead + LOOSE_AHEAD * slack * (chance(number, 23) - 0.5);
  const loose = LOOSE_ASIDE * slack * (chance(number, 29) - 0.5);
  const files = Math.min(most, most < FILES ? band.men : Math.ceil(band.men / 2));
  const { aside, back, looksBack } = nerves(v, band, number, n >= files, isSign);
  const [toX, toY] = isHolding
    ? placeOnWall(t, f, i, n)
    : onMap(x, y, band.look, right + aside + loose, ahead - back);
  const [dx, dy] = [toX - man.x, toY - man.y];
  const far = Math.sqrt(dx * dx + dy * dy);
  const thrown = throwOf(v, band, number);
  /** He gives ground and throws: for one second he stands, and then he runs after the others. Who carries the sign only walks. */
  const isThrowing =
    !isSign && band.doing === 'walks' && thrown !== undefined && thrown < THROW[0] * THROW[1];
  const step = isThrowing ? 0 : Math.min(far, (rides ? HORSE.pace : WALKS) * time);
  if (far > 0.001 && step > 0) {
    man.x += (dx / far) * step;
    man.y += (dy / far) * step;
    man.way += step;
  }
  const target = band.aim === undefined ? undefined : f.bands[band.aim];
  man.look =
    isThrowing && target
      ? lookTo(man.x * FINE, man.y * FINE, target.x, target.y, band.look)
      : looksBack
        ? opposite(band.look)
        : isIdle && step < 0.001
          ? idleLook(v, band, number)
          : band.look;
  /** He gives a step and comes on again, with his face to them. */
  const isShifting = band.doing === 'fights' && back > 0 && far > 0.02;
  const isWalking = band.doing === 'walks' || (far > 0.12 && !isShifting);
  // Who goes home in order keeps his face to them, and his feet find the way behind him.
  const isYielding = isShifting || (isWalking && band.side === 0 && band.order?.manner === 'back');
  const near = isWalking ? nearestFoe(f.bands, band) : undefined;
  const isCharge =
    !!near &&
    !band.shields &&
    band.order?.manner !== 'back' &&
    between(band, near) <= (rides ? HORSE.from : CHARGE) * FINE &&
    !isHolding;
  const act = isThrowing
    ? `throw_${Math.floor(thrown / THROW[0])}`
    : isYielding
      ? `yield_${Math.floor(man.way * 8) % 4}`
      : isWalking
        ? band.shields
          ? `guard_${feet(man, GUARDED)}`
          : isCharge
            ? `${rides ? 'canter' : 'run'}_${feet(man, RUN)}`
            : ''
        : looksBack
          ? 'ready_0'
          : actOf(v, f, band, man, { key: number, n, files, isSign });
  const rests = isIdle && !isWalking ? waitingAs(v, who, number) : undefined;
  if (rests) {
    man.look = band.look;
    show(v, t, key, man, ...rests);
  } else show(v, t, key, man, who, act, sign);
}
/** Nobody holds it any more, so it runs home. It knows the way. */
const HORSES: Record<string, string> = {
  rider: 'riderhorse',
  roadrider: 'farmhorse',
  roadriderB: 'farmhorseB',
};
function horseGoes(v: View, t: Town, key: string, man: Man, look: Look, time: number, rider: string) {
  man.horse = (man.horse ?? 0) + HORSE.pace * time;
  const [dx, dy] = AHEAD[look];
  const [x, y] = [man.x + dx * man.horse, man.y + dy * man.horse];
  const alpha = Math.min(1, (14 - man.horse) / 3);
  if (alpha <= 0) return;
  const side = headingTo(v, dx, dy);
  const picture = Math.floor((man.horse / HORSE.canter) * 8) % 8;
  place(v, t, `${key} horse`, `P${HORSES[rider]}_canter_${picture}_${side}`, {
    x,
    y,
    up: surfaceAt(t, x, y),
    alpha,
  });
}
/** What a soldier does while others work at the wall, by the man he is: picture, milliseconds of each, and how long the last ones stay. */
const WAITS: Record<string, [name: string, times: number[]][]> = {
  soldier: [['campbread', [500, 500, 500, 500, 500, 500]]],
  soldierB: [
    ['campshield', [900, 900, 900, 900, 900, 900]],
    ['campspearB', [1200, 1200, 1200, 1200]],
  ],
  soldierC: [
    ['campspear', [1200, 1200, 1200, 1200]],
    ['campblade', [300, 300, 300, 300, 300, 300, 1200, 1200]],
  ],
};
/** So long he keeps to one thing, and so many of them do something else than stand. */
const KEEPS = 16_000;
const AT_EASE = 0.6;
function waitingAs(v: View, who: string, key: number): [name: string, picture: string] | undefined {
  const list = WAITS[who];
  const clock = v.life.clock + chance(key, 53) * KEEPS;
  const luck = chance(key * 31 + Math.floor(clock / KEEPS), 59);
  if (!list || luck > AT_EASE) return undefined;
  const [name, times] = list[Math.floor((luck / AT_EASE) * list.length) % list.length];
  let left = clock % times.reduce((sum, time) => sum + time, 0);
  let picture = 0;
  while (left >= times[picture]) left -= times[picture++];
  return hasArt(`P${name}_0_0`) ? [name, String(picture)] : undefined;
}
/** Most of them look ahead. Now and then one talks to who stands beside him. */
function idleLook(v: View, band: FightBand, key: number): Look {
  const turn = Math.floor(v.life.clock / 5200 + chance(key, 43) * 7);
  const luck = chance(key * 31 + turn, 47);
  return luck < 0.7 ? band.look : (((band.look + (luck < 0.85 ? 1 : 3)) % 4) as Look);
}
/** How the heart of a band shows, beside the word in the panel: from "shaken" on the men give a step now and then and come on again, those
 * behind look over their shoulder, and the sign leans from side to side. All of it is slow: a wave of some seconds, and no shaking. */
const WAVE = 3600;
function nerves(v: View, band: FightBand, key: number, isBehind: boolean, isSign: boolean) {
  const mood = band.doing === 'fights' ? moodOf(band) : 0;
  if (mood < 2) return { aside: 0, back: 0, looksBack: false };
  const much = mood === 3 ? 1 : 0.45;
  const wave = (of: number) => Math.sin((v.life.clock / WAVE + of) * 2 * Math.PI);
  if (isSign) return { aside: 0.22 * much * wave(0), back: 0.35 * much, looksBack: false };
  const back = much * (0.12 + 0.3 * Math.max(0, wave(chance(key, 21))) + (isBehind ? 0.3 : 0));
  return { aside: 0, back, looksBack: mood === 3 && isBehind && wave(chance(key, 23)) > 0.55 };
}
/** Tiles from the edge of the field until nobody sees him any more. */
const LEAVES = 2.5;
const AHEAD_OF = new Map(Object.entries(AHEAD).map(([look, [x, y]]) => [`${x} ${y}`, Number(look)]));
const signOf = (t: Town, band: FightBand) =>
  t.state.freePlay?.war?.bands.find(({ id }) => id === band.band)?.sign ?? 0;

// ---------- before a shut gate ----------
/** Eight men round one pot. Where each of them is, in tiles from it, and what he does there. */
const CAMP: { x: number; y: number; bodies: string[]; pictures: number; time: number; men: number }[] = [
  { x: -0.55, y: 0.1, bodies: ['campsit', 'campsitC'], pictures: 6, time: 700, men: 1 },
  { x: 0.15, y: 0.6, bodies: ['campsitB', 'campsit'], pictures: 6, time: 700, men: 1 },
  { x: 0.62, y: -0.05, bodies: ['camplean', 'campleanC'], pictures: 4, time: 1200, men: 1 },
  { x: 0.35, y: -1.15, bodies: ['campbones'], pictures: 8, time: 280, men: 2 },
  { x: -0.95, y: 0.85, bodies: ['campsleep', 'campsleepC'], pictures: 4, time: 900, men: 1 },
  { x: -0.15, y: -0.6, bodies: ['campsitC', 'campsitB'], pictures: 6, time: 700, men: 1 },
  { x: 1.15, y: 0.75, bodies: ['campleanC', 'camplean'], pictures: 4, time: 1200, men: 1 },
];
const ROUND_A_POT = CAMP.reduce((sum, { men }) => sum + men, 0);
/** Milliseconds that the two who throw bones look at them. */
const LOOKS_AT_BONES = 4000;
/** Tiles from one pot to the next. */
const POTS = 3;
/** The pots of those who wait now, for their smoke. */
export function potsOf(t: Town): [x: number, y: number][] {
  const raid = t.state.freePlay?.war?.coming;
  const goal = raid?.waits === undefined ? undefined : heldGoal(t);
  const hit = goal && meetsWall(t, goal);
  if (!raid || !hit) return [];
  const pots: [number, number][] = [];
  for (const tile of campOf(t, hit.before)) {
    if (pots.length * ROUND_A_POT >= Math.min(raid.men, LIMITS.men)) break;
    const [x, y] = xyOf(t, tile);
    if (pots.every(([a, b]) => Math.abs(a - x - 0.5) + Math.abs(b - y - 0.5) >= POTS))
      pots.push([x + 0.5, y + 0.5]);
  }
  return pots;
}
/** Those who wait outside until they go. They sit round a pot, lean on a stick, throw bones or sleep, and nobody comes nearer. */
export function drawWaiting(v: View, t: Town): boolean {
  const pots = potsOf(t);
  const isSeen = pots.length > 0 && !isFlat(v);
  // The numbers below zero belong to no building.
  for (const [id, plume] of v.smoke)
    if (id < 0 && (!isSeen || id < -pots.length)) {
      plume.destroy();
      v.smoke.delete(id);
    }
  if (!isSeen) return false;
  let left = Math.min(t.state.freePlay!.war!.coming!.men, LIMITS.men);
  const { clock } = v.life;
  const put = (key: string, pose: string, x: number, y: number) =>
    place(v, t, key, pose, { x, y, up: surfaceAt(t, x, y), alpha: 1 });
  pots.forEach(([px, py], g) => {
    const [time, pictures] = ACTS.pot;
    put(`waits pot ${g}`, `Pcamppot_${Math.floor(clock / time) % pictures}_0`, px, py);
    smokeOfPot(v, -1 - g, project(v, t, px, py, surfaceAt(t, px, py)), depthOf(v, t, px, py));
    CAMP.forEach((one, i) => {
      if (left < one.men) return;
      left -= one.men;
      const key = g * CAMP.length + i;
      // Each fire has its people on other sides of it.
      const [ax, ay] = AHEAD[(g % 4) as Look];
      const [x, y] = [px - ay * one.x + ax * one.y, py + ax * one.x + ay * one.y];
      const isBones = one.men > 1;
      const all = one.time * one.pictures + (isBones ? LOOKS_AT_BONES : 0);
      const at = (clock * (0.9 + 0.2 * chance(key, 3)) + chance(key, 7) * all) % all;
      const frame = Math.min(one.pictures - 1, Math.floor(at / one.time));
      // Who sits looks at the fire.
      const look = isBones ? ((key % 4) as Look) : lookTo(x, y, px, py, 0);
      const who = one.bodies[g % one.bodies.length];
      put(`waits ${key}`, `P${who}_${frame}_${headingTo(v, ...AHEAD[look])}`, x, y);
    });
  });
  return true;
}
/** Open tiles outside, some steps from the gate and beside the street. */
const camps = new WeakMap<Town, { revision: number; tiles: number[] }>();
function campOf(t: Town, before: number): number[] {
  const old = camps.get(t);
  if (old?.revision === t.revision) return old.tiles;
  const tiles: number[] = [];
  const [bx, by] = xyOf(t, before);
  const seen = new Set([before]);
  const list = [before];
  for (const tile of list) {
    const [x, y] = xyOf(t, tile);
    const far = Math.abs(x - bx) + Math.abs(y - by);
    if (tiles.length >= 24 || far > 14) break;
    const isFree = !t.state.roads[tile] && !t.buildingAt[tile] && canStandAt(t, tile);
    if (far >= 4 && isFree) tiles.push(tile);
    for (const next of neighbours(t, tile))
      if (!seen.has(next) && !isInside(t, next) && Math.abs(t.map.height[next] - t.map.height[tile]) < 1) {
        seen.add(next);
        list.push(next);
      }
  }
  camps.set(t, { revision: t.revision, tiles });
  return tiles;
}
const canStandAt = (t: Town, tile: number) => WALL_GROUND.includes(t.map.terrain[tile]) && !isGrown(t, tile);

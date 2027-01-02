// Chooses the sentence that a person says: about his work, his home, or the town of this moment. The sentences are in
// src/data/text/voices.ts.

import { BEAUTY } from '../data/beauty';
import { godOf } from '../data/gods';
import { BEST_QUALITY, HANDSOME, MAX_FLOORS } from '../data/homes';
import { TERRAIN } from '../data/terrain';
import { GOOD_NAMES, inSentence, MONTH_NAMES, PARTNER_NAMES, VOICES, type Voice } from '../data/text';
import { firstName } from '../data/text/war';
import { JARS, partnersOf } from '../data/trade';
import { beautyOf } from '../sim/beauty';
import { today } from '../sim/calendar';
import { coinSaid, isCoinShort, speaksOfCoin } from '../sim/coin';
import { districtAt } from '../sim/districts';
import { stillHungry } from '../sim/doorShop';
import { isDrySpring } from '../sim/drought';
import { errandOf, fullPlace, isDry } from '../sim/errands';
import { isHarvest } from '../sim/farms';
import { isSmokeNear, watchCameInTime } from '../sim/fire';
import { riverNow } from '../sim/flood';
import { bowlOf, gamesNow } from '../sim/games';
import { godTemples, isOpenTemple } from '../sim/gods';
import { isBrown } from '../sim/gold';
import { inside, tileAt } from '../sim/ground';
import { countPeople, missingNeeds } from '../sim/homes';
import { isMixing } from '../sim/loaf';
import { OTHER_FOOD, PORRIDGE } from '../sim/meals';
import { isPorter } from '../sim/porters';
import { circusOf, racesNow } from '../sim/races';
import { ruinsOf } from '../sim/ruins';
import { showTopic } from '../sim/shows';
import { askMore } from '../sim/silver';
import { isStormNear, windNow } from '../sim/storm';
import { isHeavyNow, savesOnRooms } from '../sim/taxes';
import type { Town } from '../sim/town';
import type { Bld, Ruin, Walker } from '../sim/types';
import { stopsFor } from '../sim/visits';
import { isArmed, mournedAt, warOf } from '../sim/war/book';
import { raidOf } from '../sim/war/raids';
import { comesBySea } from '../sim/war/sea';
import { snowNow } from '../sim/weather';
import { templeStage, templeStageCalled } from '../sim/works';
import { isAtWater, templeOfGuest, errandOf as turnedAt } from '../view/guests';
import { bestQuality } from '../view/plans';

// ---------- what somebody could speak about ----------
function atWork(t: Town, w: Walker): Voice | undefined {
  const { month } = today(t);
  const kind = t.bld(w.bld)?.kind;
  switch (w.job) {
    case 'round':
      if (kind === 'yard') return 'repairs';
      if (kind === 'watch') return watchCameInTime(t) ? 'cameInTime' : 'watches';
      if (w.carry === 'cloth') return 'sellsCloth';
      if (w.carry === 'pottery') return 'sellsPottery';
      if (w.carry && JARS.includes(w.carry)) return 'sellsJars';
      if (w.carry && OTHER_FOOD.includes(w.carry)) return 'sellsOther';
      return w.carry && PORRIDGE.includes(w.carry) ? 'sellsGrain' : 'sellsBread';
    case 'cart':
      if (isPorter(t, w)) return w.units ? 'porterFull' : 'porterEmpty';
      return w.units ? 'cartFull' : 'cartEmpty';
    case 'mover':
      return w.leaves ? 'leavesTown' : 'arrives';
    case 'merchant':
      return merchantTopic(w);
    case 'barge':
      return w.trip?.own === undefined ? 'barge' : 'ownShip';
    case 'hand':
      return w.units ? 'fromField' : 'toField';
    case 'farmer':
      return w.left === 1 ? 'fromRow' : 'toRow';
    case 'herder':
      if (kind === 'pigs') return month === 1 || month >= 11 ? 'pigsInWinter' : 'pigs';
      return month === 4 || month === 5 ? 'shearing' : 'sheep';
    case 'woodman':
      return w.units ? 'fromTree' : 'toTree';
    case 'ox':
      return w.left === 1 || w.left === 3 ? 'oxWithBlock' : 'oxToRock';
    case 'boat':
      return w.left !== 1 ? 'boatOut' : w.units ? 'boatFull' : 'boatEmpty';
    case 'stranger':
      return 'godStranger';
    case 'master':
      return w.left ? 'mastersLeave' : 'mastersCome';
    case 'pedlar':
      return 'pedlar';
    case 'resident':
      return undefined;
  }
}
function merchantTopic(w: Walker): Voice {
  const brings = w.trip ? w.trip.stops.some(({ way }) => way === 'in') : w.carry === 'grain' && !!w.units;
  if (w.place !== undefined) return brings ? 'merchantBrings' : 'merchantComes';
  return w.units ? 'merchantLeaves' : 'merchantComes';
}

/** So many months a family speaks about its new roof. */
const NEW_ROOF = 6;
/** The first thing on the mind of a family: hunger, smoke, what it lost, what keeps it small, what it wants next. */
function atHome(t: Town, home: Bld): Voice {
  if (stillHungry(home)) return 'hungry';
  if (mournedAt(t, home.id)) return 'mourns';
  if (isSmokeNear(t, home)) return 'smellsSmoke';
  if (home.risen !== undefined && home.site) return 'lostRoof';
  if (home.risen !== undefined && t.month() - home.risen < NEW_ROOF) return 'builtAgain';
  const [lost] = missingNeeds(t, home, home.q);
  if (lost) return lost;
  if (home.live && home.floors < MAX_FLOORS[home.q] && fullPlace(t, home)) return 'full';
  if (home.q >= HANDSOME) return 'handsome';
  const [need] = missingNeeds(t, home, Math.min(bestQuality(t), home.q + 1));
  // Nobody has to become Handsome. Only who lives in Fine surroundings thinks of it.
  if (home.q === BEST_QUALITY) return need && beautyOf(t, home) >= BEAUTY.fine ? need : 'best';
  return need ?? 'content';
}
/** Where a resident goes now, or the jar that the picture shows on the way back. Who comes from a shrine has none. */
function onTheWay(t: Town, w: Walker): Voice | undefined {
  if (w.left) return isAtWater(t, w) ? 'withJar' : undefined;
  const errand = errandOf(t.bld(w.place)?.kind);
  return errand && ({ water: 'toWater', shrine: 'toShrine', baths: 'toBaths' } as const)[errand];
}

const SMALL_TOWN = 100;
const LARGE_TOWN = 500;
const WATERS: number[] = [TERRAIN.water, TERRAIN.sea, TERRAIN.fish, TERRAIN.ford];
/** So many tiles from the bank people still hear the water. */
const HEARS_WATER = 8;
function isNearWater(t: Town, { x, y }: Bld) {
  for (let b = y - HEARS_WATER; b <= y + HEARS_WATER; b++)
    for (let a = x - HEARS_WATER; a <= x + HEARS_WATER; a++)
      if (inside(t, a, b) && WATERS.includes(t.map.terrain[tileAt(t, a, b)])) return true;
  return false;
}
const districtOf = (t: Town, home?: Bld) => home && districtAt(t, tileAt(t, home.x, home.y))?.name;
/** One topic for each god whose doors are open. */
const openTemples = (t: Town) =>
  godTemples(t).map((b): [topic: Voice, isTrue: boolean] => [godOf(b)!, isOpenTemple(b)]);
/** So many months after a fight people still speak of it. */
const AFTER_FIGHT = 4;
export const isBandOut = (t: Town) => !!warOf(t)?.bands.some(({ called }) => called);
const hadFight = (t: Town, atSea = false) =>
  isArmed(t) &&
  !!warOf(t)?.past.some((one) => one.ours && !!one.sea === atSea && t.month() - one.month < AFTER_FIGHT);
/** What is over in some weeks: people speak of it before they speak of their work. */
export function streetNews(t: Town) {
  const [track, bowl] = [circusOf(t), bowlOf(t)];
  const topics = [
    ['races', !!track && racesNow(t, track)],
    ['guestsHere', !!bowl && gamesNow(t, bowl)],
    ['afterRaid', hadFight(t)],
    ['afterSea', hadFight(t, true)],
    ['riverRises', riverNow(t) === 'rises'],
    ['stormNear', isStormNear(t)],
    ['storm', windNow(t) > 0],
    ['snow', snowNow(t) > 0],
  ] as const;
  const show = showTopic(t);
  return [...(show ? [show] : []), ...topics.flatMap(([topic, isTrue]) => (isTrue ? [topic] : []))];
}
/** What the whole street speaks about now, the news first. */
function inTown(t: Town, home: Bld): Voice[] {
  const { month, season } = today(t);
  const people = countPeople(t);
  const { walkers, blds, story } = t.state;
  const river = riverNow(t);
  const raid = raidOf(t);
  const isByBoat = !!raid && comesBySea(raid.who);
  const topics: [topic: Voice, isTrue: boolean][] = [
    ['harvest', isHarvest(month) && blds.some((b) => (b.crop?.grown ?? 0) > 0 && b.crop!.cut < 1)],
    [isByBoat ? 'seaTold' : 'raidTold', !!raid && !isBandOut(t)],
    [raid?.answer === 'sail' ? 'shipsOut' : 'bandOut', isBandOut(t)],
    ['afterRaid', hadFight(t)],
    ['afterSea', hadFight(t, true)],
    ['coinShort', isCoinShort(t)],
    ['thinSilver', askMore(t) > 0],
    ['heavyTax', savesOnRooms(t, home) && isHeavyNow(t)],
    ['coinHalves', speaksOfCoin(t, 'halved')],
    ['brownWater', isBrown(t)],
    ['coinNew', speaksOfCoin(t, 'struck')],
    ['sawTents', ruinsOf(t).some(({ floors }) => floors > 0)],
    ['neighbour', walkers.some((w) => w.job === 'mover' && !w.leaves)],
    ['drySpring', isDrySpring(t)],
    ['snow', snowNow(t) > 0],
    ['stormNear', isStormNear(t)],
    ['storm', windNow(t) > 0],
    ['riverRises', river === 'rises'],
    ['riverHigh', river === 'high'],
    // In winter everybody looks at it, and in summer it is only a field.
    ['riverMud', river === 'mud' && (season === 'winter' || season === 'spring')],
    ['mixedLoaf', isMixing(t)],
    ['beer', !!home.beer],
    ['dry', isDry(t) && t.bld(home.at.water)?.kind === 'well'],
    ['paved', !!story?.paving && !story.paving.tiles.length],
    [season, true],
    ['district', !!districtOf(t, home)],
    ['temple', templeStage(t) >= templeStageCalled('walls')],
    ...openTemples(t),
    ['smallTown', people < SMALL_TOWN],
    ['largeTown', people >= LARGE_TOWN],
    ['river', isNearWater(t, home)],
  ];
  const show = showTopic(t);
  return [...(show ? [show] : []), ...topics.filter(([, isTrue]) => isTrue).map(([topic]) => topic)];
}

/** What this person speaks about now. At home every second turn is about the home, and the others about his errand and the town. */
export function topicOf(t: Town, w: Walker, turn = 0): Voice {
  const visitor = stopsFor(t, w);
  if (visitor) return visitor;
  const work = atWork(t, w);
  if (work) return work;
  if (w.stays !== undefined) {
    const place = templeOfGuest(t, w);
    if (place?.kind === 'peaceAltar') return 'peace';
    if (place?.kind === 'greatSundial') return 'ship';
    if (place?.kind === 'roundTomb') return 'grave';
    if (place?.kind === 'fountainWall') return 'evening';
    if (place?.kind === 'library') return 'books';
    if (place?.kind === 'forum') return 'square';
    if (place?.kind === 'amphitheatre' || place?.kind === 'colosseum') return 'guestsHere';
    return place?.kind === 'circus' || place?.kind === 'greatCircus' ? 'races' : (godOf(place) ?? 'feast');
  }
  const show = showTopic(t);
  // He goes to the theatre, or comes from there.
  if (w.show !== undefined && show) return show;
  const home = t.bld(w.bld);
  if (!home?.live) return 'stranger';
  const mind = atHome(t, home);
  // Hunger leaves no room for the weather.
  if (mind === 'hungry') return mind;
  // Every second one says what his home needs. The others speak about their errand and the town.
  if (turn % 2 === 0) return mind;
  const others = [onTheWay(t, w), ...inTown(t, home)].filter((topic) => topic !== undefined);
  return others[((turn - 1) / 2) % others.length];
}

// ---------- the words ----------
/** The last line of each list. The next one is the next in the list, so nothing comes back before all were heard. */
const last = new Map<Voice, number>();
function nextLine(topic: Voice, walker: number): string {
  const lines = VOICES[topic];
  // Only the pedlar has a number below zero: see pedlar.ts.
  const next = ((last.get(topic) ?? Math.abs(walker)) + 1) % lines.length;
  last.set(topic, next);
  return lines[next];
}
const small = (words: string) => words.toLowerCase();
/** The place that a sentence is about: the one without room, or the one where he goes or was. */
function placeIn(topic: Voice, t: Town, w: Walker): Bld | undefined {
  const home = t.bld(w.bld);
  if (home?.kind !== 'plot') return undefined;
  if (topic === 'full') return fullPlace(t, home);
  return w.left ? turnedAt(t, w) : t.bld(w.place);
}
function fill(topic: Voice, line: string, t: Town, w: Walker): string {
  const place = placeIn(topic, t, w);
  const good = w.trip?.stops.find(({ way }) => way === 'in')?.good ?? w.carry;
  const words: Record<string, string> = {
    people: String(countPeople(t)),
    good: good ? small(GOOD_NAMES[good]) : 'goods',
    place: inSentence(place?.kind ?? 'well'),
    partner: PARTNER_NAMES[w.trip?.partner ?? partnersOf(t.map)[0]],
    coin: coinSaid(t),
    month: MONTH_NAMES[today(t).month - 1],
    // Only letters, numbers and a few signs get into a name: see isDistrictName().
    district: districtOf(t, t.bld(w.bld)) ?? '',
    name: firstName(mournedAt(t, w.bld) ?? { first: 0 }),
  };
  const said = line.replace(/\{(\w+)\}/g, (_, name: string) => words[name]);
  return said[0].toUpperCase() + said.slice(1);
}

/** The family in the tents beside a ruin. */
export const tentsSay = (ruin: Ruin): string => nextLine('lostRoof', ruin.id);

/** The family at home: what is on its mind now. */
export function homeSays(t: Town, home: Bld): string {
  const topic = atHome(t, home);
  const somebody: Walker = { id: home.id, job: 'resident', bld: home.id, path: [], i: 0, t: 0, wait: 0 };
  return fill(topic, nextLine(topic, home.id), t, somebody);
}

/** So many topics of the town one person has. Each has others. */
const TOPICS = 9;
/** What his trade, his home and his street give this person to say, always the same as long as it is true. */
export function quietLines(t: Town, w: Walker): string[] {
  const turns = new Set([0, 1 + 2 * (Math.abs(w.id) % TOPICS)]);
  const topics = new Set([...turns].map((turn) => topicOf(t, w, turn)));
  // The number of people changes each day, and a sentence must not change while he says it.
  return [...topics].flatMap((topic) =>
    VOICES[topic].filter((line) => !line.includes('{people}')).map((line) => fill(topic, line, t, w)),
  );
}

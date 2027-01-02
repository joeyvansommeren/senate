// The ships of war of a town: where they lie, who is on board, and how much they count. The yard builds and mends them as it does all ships
// (slip.ts). Who rows is a free man of the town, and is paid for his months as everybody who works. The spears come from a band.
import { HULLS, isWarHull, MEND, type WarHull } from '../../data/hulls';
import { SHIP_WORDS } from '../../data/text/ships';
import { BANDS } from '../../data/war/rules';
import { FLEET, WAR_SHIPS } from '../../data/war/ships';
import { UNITS } from '../../data/war/units';
import { today } from '../calendar';
import { tileAt } from '../ground';
import { ruinsOf } from '../ruins';
import { isOnStocks, isSound, shipsOf, soundUntil } from '../ships';
import { launchTile, watersBefore } from '../shoreSide';
import { planStaff, shareWorkers } from '../staff';
import type { Town } from '../town';
import type { Band, Bld, Man, Ship } from '../types';
import { bestWater, hasWideWater } from '../waters';
import { waysOverWater } from '../ways';
import { countRowers, whoLives } from './bands';
import { isArmed, isReady, settingOf, warOf } from './book';

export type WarShip = Ship & { kind: WarHull };
const isOfWar = (ship: Ship): ship is WarShip => isWarHull(ship.kind);
export const warShips = (t: Town): WarShip[] => shipsOf(t).filter(isOfWar);

const sheds = (t: Town) => t.listOf('ship sheds', ['shipshed']);
/** Somebody may come over the water here. A town that chose raids before there were ships knows nothing of it until it builds a shed. */
export const hasSeaWar = (t: Town) =>
  isArmed(t) && hasWideWater(t.map) && (!!warOf(t)!.sea || sheds(t).some((b) => !b.site));
export const isRowing = (month: number) => month >= FLEET.months[0] && month <= FLEET.months[1];

// ---------- a place for a new one ----------
const growing = (t: Town) =>
  t.listOf('slip', ['slip']).filter(({ hull }) => hull && hull.mends === undefined && isWarHull(hull.kind));
const inShed = (t: Town, { id }: Bld) =>
  warShips(t).filter(({ home }) => home === id).length +
  growing(t).filter(({ hull }) => hull!.home === id).length;
/** A shed with a free bay to which a hull gets from this tile of water. */
export function shedFor(t: Town, launch: number | undefined): Bld | undefined {
  const free = sheds(t).filter((b) => !b.site && inShed(t, b) < FLEET.bays);
  if (launch === undefined || !free.length) return undefined;
  const water = waysOverWater(t, [launch]);
  return free.find((b) => watersBefore(t, b).some((tile) => water.has(tile)));
}
/** Why this yard cannot build her now. Empty if it can. */
export function warHullProblem(t: Town, yard: Bld, kind: WarHull): string {
  const { setting, water } = WAR_SHIPS[kind];
  if (!isArmed(t)) return SHIP_WORDS.peace;
  if (setting && setting !== settingOf(t)) return SHIP_WORDS.onlyWars;
  if (water && bestWater(t.map, watersBefore(t, yard)) !== water) return SHIP_WORDS.onlySea;
  const isKnown = HULLS[kind].steps.every(({ goods }) =>
    Object.keys(goods).every((good) => (t.rules.goods as string[]).includes(good)),
  );
  if (!isKnown) return SHIP_WORDS.noBronze;
  if (warShips(t).length + growing(t).length >= FLEET.most) return SHIP_WORDS.fleetFull;
  return shedFor(t, launchTile(t, yard)) ? '' : SHIP_WORDS.noShed;
}
/** Her shed is gone: she goes to another one, or lies on the bank until there is one. */
export function findSheds(t: Town) {
  for (const ship of warShips(t)) {
    if (t.bld(ship.home)?.kind === 'shipshed') continue;
    const place = sheds(t).find((b) => !b.site && inShed(t, b) < FLEET.bays);
    if (place) ship.home = place.id;
  }
}

// ---------- who is on board ----------
const isShed = (b: Bld | undefined): b is Bld => b?.kind === 'shipshed' && !b.site;
/** In that month, or on the day of a raid, nobody goes out in her any more. In winter the yard makes an old one sound again. */
function isTooOld(t: Town, ship: WarShip, when: Sailing): boolean {
  const now = t.month();
  const month = when === 'now' ? now : when === 'called' ? (warOf(t)?.coming?.due ?? now) : when;
  if (month < soundUntil(ship)) return false;
  for (let at = now; at < month; at++)
    if (MEND.months.includes(((today(t).month - 1 + at - now) % 12) + 1)) return false;
  return true;
}
/** Sound, and in or before a shed that works. */
const isInUse = (t: Town, ship: WarShip, when: Sailing = 'now') =>
  isShed(t.bld(ship.home)) &&
  !t.bld(ship.home)!.paused &&
  isSound(t, ship) &&
  !isTooOld(t, ship, when) &&
  !isOnStocks(t, ship);
/** The ships go out, and the month of the call has come. */
export function isSailCalled(t: Town, month = t.month()): boolean {
  const raid = warOf(t)?.coming;
  return raid?.answer === 'sail' && raid.due - month <= BANDS.called && month <= raid.due;
}
/** A row of spears fights on a deck as in a field. Nobody else does. */
export const mayServe = ({ unit }: Pick<Band, 'unit'>) =>
  !!UNITS[unit].pieces.includes('blades') && !UNITS[unit].rides;

// ---------- who sails ----------
/** When: 'now' is this tick. 'called' is the day on which all go out, whatever was answered. A number is a month since the start. */
export type Sailing = 'now' | 'called' | number;
export interface Crew {
  ship: WarShip;
  /** The spears on board, with the band of each. They live here. */
  marines: { band: Band; man: Man }[];
}
/** Hands that leave their other work for her: who rows, and the spears. */
const handsOf = ({ ship, marines }: Crew) => HULLS[ship.kind].crew + marines.length;
/** From April to October if she is on guard, and else from a month before the day on which the ships go out. */
function isWanted(t: Town, ship: WarShip, when: Sailing): boolean {
  if (when === 'called') return true;
  const month = when === 'now' ? t.month() : when;
  const ofYear = ((today(t).month - 1 + month - t.month()) % 12) + 1;
  return (!!ship.guard && isRowing(ofYear)) || isSailCalled(t, month);
}
/** Who lives here and has all his arms, in the bands that serve on the ships. */
const spearsAboard = (t: Town): Crew['marines'] =>
  (warOf(t)?.bands ?? [])
    .filter(({ aboard }) => aboard)
    .map((band) => ({ band, men: whoLives(t, band) }))
    .filter(({ band, men }) => isReady({ ...band, men }))
    .flatMap(({ band, men }) => men.map((man) => ({ band, man })));
/** Puts people on the ships, one ship after the other, as long as there are spears and free hands: nobody leaves his work for a ship that
 * stays. Only planStaff() asks this, which knows who is free. All others ask whoSails(). */
export function seatCrews(
  t: Town,
  free: number,
  when: Sailing,
  isOpen: (shed: Bld) => boolean,
  isMine: (ship: WarShip) => boolean = () => true,
): Crew[] {
  if (!warShips(t).length || !hasSeaWar(t)) return [];
  const spears = spearsAboard(t);
  const crews: Crew[] = [];
  const list = warShips(t)
    .filter(
      (ship) =>
        isMine(ship) && isInUse(t, ship, when) && isOpen(t.bld(ship.home)!) && isWanted(t, ship, when),
    )
    .sort((a, b) => WAR_SHIPS[b.kind].counts - WAR_SHIPS[a.kind].counts || a.id - b.id);
  // Nobody rows who stands in a band, and nobody rows on two ships. So there may be fewer people than hands.
  let people = list.length ? countRowers(t) : 0;
  for (const ship of list) {
    const { marines } = WAR_SHIPS[ship.kind];
    const { crew: rows } = HULLS[ship.kind];
    if (spears.length < marines || people < rows || free < rows + marines) continue;
    people -= rows;
    const crew = { ship, marines: spears.splice(0, marines) };
    free -= handsOf(crew);
    crews.push(crew);
  }
  return crews;
}
export const handsOnShips = (crews: Crew[]) => crews.reduce((sum, crew) => sum + handsOf(crew), 0);
/** The ships that really go out then, the largest first, with the living people on each. Work and pay, the closed sea, the captain, the
 * odds, the fight and the picture all ask here, so they cannot tell different things. */
export function whoSails(t: Town, when: Sailing): Crew[] {
  if (!warShips(t).length) return [];
  // Who sits on the benches now was settled when the hands were shared, and it lies in the save.
  if (when === 'now')
    return seatCrews(
      t,
      Number.POSITIVE_INFINITY,
      when,
      (shed) => shed.staffed,
      ({ crewed }) => !!crewed,
    );
  const isAsked = warShips(t).some((ship) => isInUse(t, ship, when) && isWanted(t, ship, when));
  return isAsked ? planStaff(t, when).ships : [];
}
/** Somebody looks after a shed as long as a ship lies there. */
export const keepersAt = (t: Town, b: Bld) =>
  warShips(t).some(({ home }) => home === b.id) ? FLEET.keeper : 0;
/** Hands at a shed: somebody who looks after it, and those who row now. */
export function handsAtShed(t: Town, b: Bld): number {
  return whoSails(t, 'now').reduce(
    (sum, { ship }) => sum + (ship.home === b.id ? HULLS[ship.kind].crew : 0),
    keepersAt(t, b),
  );
}
/** Spears that stand on a deck now, and not at their work. */
export const spearsOut = (t: Town) =>
  whoSails(t, 'now').reduce((sum, { marines }) => sum + marines.length, 0);
/** For so many men in boats the ships on the water count, before anybody strikes a blow. */
export const fleetCounts = (t: Town, month = t.month()) =>
  whoSails(t, month === t.month() ? 'now' : month).reduce(
    (sum, { ship }) => sum + WAR_SHIPS[ship.kind].counts,
    0,
  );
/** As long as the ships are called, the bands with somebody on a deck are out, and no others of those who serve there. */
export function callSpears(t: Town) {
  const book = warOf(t);
  if (!book || book.fight || !book.bands.some(({ aboard }) => aboard)) return;
  const out = new Set(
    isSailCalled(t) ? whoSails(t, 'now').flatMap(({ marines }) => marines.map((m) => m.band)) : [],
  );
  for (const band of book.bands) {
    if (!band.aboard || !!band.called === out.has(band)) continue;
    if (out.has(band)) band.called = true;
    else delete band.called;
    t.revision++;
  }
}
/** What one ship waits for, or undefined if she could go out. */
export type ShipWait = 'shed' | 'paused' | 'yard' | 'broken' | 'old' | 'marines' | 'rowers';
export function shipWait(t: Town, ship: WarShip): ShipWait | undefined {
  if (!isShed(t.bld(ship.home))) return 'shed';
  if (t.bld(ship.home)!.paused) return 'paused';
  if (isOnStocks(t, ship)) return 'yard';
  if (!isSound(t, ship)) return 'broken';
  if (isTooOld(t, ship, 'called')) return 'old';
  const crews = whoSails(t, isWanted(t, ship, 'now') ? 'now' : 'called');
  if (crews.some((one) => one.ship === ship)) return undefined;
  // What the others leave for her.
  const left = spearsAboard(t).length - crews.reduce((sum, { marines }) => sum + marines.length, 0);
  return left < WAR_SHIPS[ship.kind].marines ? 'marines' : 'rowers';
}

/** The sign above a band or a ship of ours in a fight. Each ship has one of her own, by her place among the others. */
export function signOf(t: Town, { band, ship }: { band?: number; ship?: number }): number {
  if (ship !== undefined)
    return Math.max(
      0,
      warShips(t).findIndex(({ id }) => id === ship),
    );
  return warOf(t)?.bands.find(({ id }) => id === band)?.sign ?? 0;
}

/** Did the player himself keep the ships at home: he stopped a shed of theirs, or took it away? A shed that burnt is an accident. */
export const isKeptHome = (t: Town) =>
  warShips(t).some(({ home }) => {
    const shed = t.bld(home);
    return shed ? !!shed.paused : !ruinsOf(t).some(({ id }) => id === home);
  });

// ---------- the two orders ----------
/** The player sends her out on guard from April to October, or leaves her dry until a day comes. */
export function setGuard(t: Town, id: number, on: boolean) {
  const ship = warShips(t).find((one) => one.id === id);
  if (!ship || !!ship.guard === on || warOf(t)?.fight) return;
  const set = (now: boolean) => {
    if (now) ship.guard = true;
    else delete ship.guard;
    shareWorkers(t);
    t.revision++;
  };
  set(on);
  t.remember(() => set(!on));
}
/** A band serves on the ships from now on, or on land again. Who is out already stays where he is. */
export function setAboard(t: Town, id: number, on: boolean): boolean {
  const band = warOf(t)?.bands.find((b) => b.id === id);
  if (!band || band.called || warOf(t)!.fight || !!band.aboard === on) return false;
  if (on && !(mayServe(band) && hasSeaWar(t))) return false;
  if (on) band.aboard = true;
  else delete band.aboard;
  callSpears(t);
  // A ship on guard that has her spears now wants her rowers.
  shareWorkers(t);
  t.revision++;
  return true;
}
export const tileOfShip = (t: Town, ship: Ship) => {
  const home = t.bld(ship.home);
  return home && tileAt(t, home.x, home.y);
};

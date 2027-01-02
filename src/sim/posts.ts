// The inn at the gate and the port: who comes, by which way, to which place, and how much he can carry. The carts, the look ahead, the
// page of trade and the panels all ask here, so that they always speak of the same visit.

import { BLOCKS, LOAD } from '../data/goods';
import { HULLS } from '../data/hulls';
import {
  CARAVAN,
  CRANE_LOADS,
  DUES_OF,
  type Dues,
  GRAIN_FLOOR,
  GUESTS,
  INN,
  isPostKind,
  LAKE_PORT,
  MULES,
  OWN_SCALES,
  PORT,
  POST_EXPORTS,
  POST_HANDS,
  POST_KINDS,
  POST_ROOM,
  VESSELS,
  WALL_MONTHS,
} from '../data/posts';
import { PARTNER_NAMES } from '../data/text';
import { POST_WORDS } from '../data/text/posts';
import { OX_CART, PARTNER_DEFS } from '../data/trade';
import { today } from './calendar';
import { mapOfTown } from './clearing';
import { isRoadShut } from './events';
import { quayDues } from './gods';
import { tileAt } from './ground';
import { bargeSails } from './harbour';
import { staysAway } from './hidden';
import { sailsByLight } from './lighthouse';
import { crewsAt } from './ships';
import { isFromBefore, isWharf } from './shoreSide';
import { addNotice } from './story/wall';
import type { Town } from './town';
import { isWorkingQuay, tradeOrder } from './trade';
import type { Bld, Good, GuestPartner, Kind, MapDef, Partner, Ship } from './types';
import { shipFor } from './voyages';
import { isSeaShut } from './war/sea';
import { openWaresOfPartner } from './wares';
import { wayToEdge } from './water';

// ---------- the two places ----------
const doneOf = (b: Bld | undefined) => b?.work?.done ?? 0;
/** Goods lie there for strangers: a quay, a port or an inn. */
export const POSTS: Kind[] = ['quay', ...POST_KINDS];
export const isPost = (b: Pick<Bld, 'kind'> | undefined) => !!b && POSTS.includes(b.kind);
export const WATER_POSTS: Kind[] = ['port', 'quay'];
/** It has a floor and a roof, while people may still build its next part. */
export const isOpenPost = (b: Bld) => isPostKind(b.kind) && !b.site && doneOf(b) > 0;
const worksNow = (b: Bld) => isOpenPost(b) && b.staffed && !b.paused;

/** Hands that serve here now, without those who build the next part. */
export const handsAtPost = (t: Town, b: Bld) =>
  isPostKind(b.kind) ? POST_HANDS[b.kind][doneOf(b)] + (b.kind === 'port' ? crewsAt(t, b) : 0) : 0;
/** Units of each good that find room by now. */
export function roomAtPost(b: Bld, good?: Good): number {
  if (!isPostKind(b.kind)) return 0;
  if (good === 'grain' && b.kind === 'port' && doneOf(b) >= PORT.crane) return GRAIN_FLOOR * LOAD;
  return POST_ROOM[b.kind][doneOf(b)] * LOAD;
}

/** One town has one of each. A second one from another version stands there and does nothing. */
export const placeOf = (t: Town, kind: 'port' | 'gateInn') => t.listOf(kind, [kind])[0] as Bld | undefined;
export function innOf(t: Town): Bld | undefined {
  const b = placeOf(t, 'gateInn');
  return b && worksNow(b) ? b : undefined;
}
export function portOf(t: Town, stage = PORT.pier): Bld | undefined {
  const b = placeOf(t, 'port');
  return b && worksNow(b) && doneOf(b) >= stage && wayToEdge(t, b) ? b : undefined;
}
/** Where boats moor: at the port, or else at the oldest quay that works. */
export const waterPost = (t: Town): Bld | undefined =>
  portOf(t) ?? t.listOf('quay', ['quay']).find((b) => isWorkingQuay(b) && wayToEdge(t, b));
export const waterPosts = (t: Town) => t.listOf('quays and ports', WATER_POSTS);
export const hasBreakwater = (t: Town) => doneOf(placeOf(t, 'port')) >= PORT.wall;

// ---------- who comes, and how ----------
export const isGuest = (partner: Partner): partner is GuestPartner => !!PARTNER_DEFS[partner].guest;
const monthAfter = (t: Town, after: number) => ((today(t).month - 1 + after) % 12) + 1;
function sailsIn(t: Town, partner: Partner, after: number) {
  if (staysAway(t, partner, t.month() + after)) return false;
  const vessel = PARTNER_DEFS[partner].vessel ?? 'barge';
  if (vessel === 'barge') return bargeSails(t, after);
  const month = monthAfter(t, after);
  return (
    VESSELS[vessel].months.includes(month) ||
    (vessel === 'coaster' && sailsByLight(t, month)) ||
    (vessel === 'coaster' && WALL_MONTHS.includes(month) && hasBreakwater(t))
  );
}
const sailsNow = (t: Town, partner: Partner, after: number) =>
  sailsIn(t, partner, after) && !isSeaShut(t, t.month() + after);
export interface Visit {
  by: 'water' | 'land';
  /** Where he stops. Without it he drives to the stores himself. */
  post?: Bld;
  /** Units that he can bring, and that he can take. */
  room: number;
  /** Our own ship goes in his place. */
  ship?: Ship;
}
/** A block of stone goes straight from its store onto his cart, and no inn has a crane. */
const takesStone = (t: Town, partner: Partner) =>
  BLOCKS.some((good) => t.rules.goods.includes(good) && tradeOrder(t, partner, good).kind === 'sell');

/** How this partner would come so many months from now. Undefined if he stays away. */
export const visitOf = (t: Town, partner: Partner, after = 0): Visit | undefined =>
  waitsForSea(t, partner, after) ? undefined : openVisit(t, partner, after);
/** He would come by water in this month. His boat is loaded, and he waits at home until the sea is open, whatever the quay does now. When
 * his boat rests in winter he comes by cart as always. */
export function waitsForSea(t: Town, partner: Partner, after = 0): boolean {
  const raid = t.state.freePlay?.war?.coming;
  if (!raid || !(PARTNER_DEFS[partner].hasBarge || PARTNER_DEFS[partner].guest === 'port')) return false;
  return (!!raid.quay || knowsQuay(t)) && isSeaShut(t, t.month() + after) && sailsIn(t, partner, after);
}
/** Partners know a place where they may moor, also when it rests. */
export const knowsQuay = (t: Town) => waterPosts(t).some((b) => !b.site);
/** Today he would have come, and the boats before the coast are the one reason why he does not. */
export const isVisitLost = (t: Town, partner: Partner) =>
  waitsForSea(t, partner) && !!openVisit(t, partner, 0);
/** The same as if nobody lay before the coast. */
function openVisit(t: Town, partner: Partner, after: number): Visit | undefined {
  const { guest, hasBarge, vessel } = PARTNER_DEFS[partner];
  if (guest === 'port' || hasBarge) {
    const post = guest === 'port' ? portOf(t, stageFor(t, partner)) : waterPost(t);
    if (post && sailsIn(t, partner, after)) {
      const ship = vessel === 'grainship' ? undefined : shipFor(t, post, after);
      return { by: 'water', post, room: vesselRoom(partner, post, ship), ...(ship && { ship }) };
    }
    if (guest || t.rules.partners[partner].onlyBoat) return undefined;
  }
  if (isRoadShut(t, partner, t.month() + after)) return undefined;
  const inn = innOf(t);
  if (guest) {
    if (!inn || doneOf(inn) < stageFor(t, partner)) return undefined;
    return { by: 'land', post: inn, room: (doneOf(inn) >= INN.stable ? CARAVAN : MULES) * LOAD };
  }
  if (!inn || takesStone(t, partner)) return { by: 'land', room: OX_CART };
  return { by: 'land', post: inn, room: doneOf(inn) >= INN.stable ? CARAVAN * LOAD : OX_CART };
}
/** He comes over the water then, and to a port. Also asked for each price, so it only looks at the months and the port. */
export function moorsAtPort(t: Town, partner: Partner, after: number): boolean {
  const { guest, hasBarge } = PARTNER_DEFS[partner];
  if (!(guest === 'port' || (hasBarge && !guest))) return false;
  return !!portOf(t, guest ? stageFor(t, partner) : PORT.pier) && sailsNow(t, partner, after);
}
/** The same for any quay. */
export function comesByWater(t: Town, partner: Partner, after: number): boolean {
  const { guest, hasBarge } = PARTNER_DEFS[partner];
  return (
    (guest === 'port' ? !!portOf(t, stageFor(t, partner)) : !!hasBarge && !guest && !!waterPost(t)) &&
    sailsNow(t, partner, after)
  );
}
/** Units on a ship of our own. The crane loads her as well as any other. */
export const roomOfShip = ({ kind }: Pick<Ship, 'kind'>, post: Bld) =>
  (HULLS[kind].loads + (post.kind === 'port' && doneOf(post) >= PORT.crane ? CRANE_LOADS : 0)) * LOAD;
function vesselRoom(partner: Partner, post: Bld, ship: Ship | undefined) {
  if (ship) return roomOfShip(ship, post);
  const vessel = PARTNER_DEFS[partner].vessel ?? 'barge';
  const crane =
    vessel !== 'grainship' && post.kind === 'port' && doneOf(post) >= PORT.crane ? CRANE_LOADS : 0;
  return (VESSELS[vessel].loads + crane) * LOAD;
}
const guestsOf = (map: Pick<MapDef, 'key'>) => GUESTS[map.key] ?? [];
const stageFor = (t: Town, partner: Partner) =>
  guestsOf(t.map).find((one) => one.partner === partner)?.stage ?? 1;
/** Why this guest does not come, in words. */
export function guestWait(t: Town, partner: Partner): string {
  const { guest } = PARTNER_DEFS[partner];
  if (guest === 'gateInn') return POST_WORDS.waits.inn;
  if (!portOf(t, stageFor(t, partner))) return POST_WORDS.waits.port;
  return PARTNER_DEFS[partner].vessel === 'grainship' ? POST_WORDS.waits.grain : POST_WORDS.waits.season;
}

// ---------- somebody new ----------
/** From now on this town trades with him. His orders and his page in the book of the year begin empty. */
export function joinPartner(t: Town, partner: GuestPartner) {
  const book = t.state.freePlay!;
  if (book.posts?.partners.includes(partner)) return false;
  book.posts = { ...book.posts, partners: [...(book.posts?.partners ?? []), partner] };
  book.trade.orders[partner] = {};
  book.trade.done[partner] = { sold: {}, bought: {} };
  if (book.market) {
    book.market.sold[partner] = {};
    book.market.bought[partner] = {};
  }
  t.map = mapOfTown(t.map, t.state);
  openWaresOfPartner(t, partner);
  t.revision++;
  return true;
}
/** A stage of an inn or a port is ready: whoever waited for it comes. */
export function postStageDone(t: Town, b: Bld) {
  const place = tileAt(t, b.x, b.y);
  for (const { partner, post, stage } of guestsOf(t.map))
    if (post === b.kind && doneOf(b) >= stage && joinPartner(t, partner))
      addNotice(
        t,
        t.state.freePlay!,
        'news',
        `post-${partner}`,
        POST_WORDS.news[partner] ?? POST_WORDS.comes(PARTNER_NAMES[partner]),
        place,
      );
}

// ---------- what it does to the limits ----------
const scalesAreTheirs = (t: Town) => {
  const inn = placeOf(t, 'gateInn');
  return doneOf(inn) >= INN.scales && inn!.work!.answer === 'theirs';
};
/** The first good on the list of a partner by land, who weighs with his own scales. */
const firstWish = (t: Town, partner: Partner) =>
  (Object.keys(t.rules.partners[partner].buys) as Good[]).find((good) => t.rules.goods.includes(good));
/** Loads a year with this partner, from those of his list: more over a lake port and with his own scales, fewer under heavy dues. */
export function loadsAtPost(t: Town, partner: Partner, good: Good, way: 'sell' | 'buy', loads: number) {
  if (!loads || !t.state.freePlay?.posts) {
    // The lake port brings nobody new, so there may be no book yet.
    return loads && partner === LAKE_PORT.partner && hasLakePort(t) ? loads * LAKE_PORT.times : loads;
  }
  let most = partner === LAKE_PORT.partner && hasLakePort(t) ? loads * LAKE_PORT.times : loads;
  if (way !== 'sell') return most;
  const byLand = !PARTNER_DEFS[partner].hasBarge;
  if (byLand && scalesAreTheirs(t) && firstWish(t, partner) === good) most += OWN_SCALES;
  const { less } = DUES_OF[duesNow(t)];
  return less && asksDues(t, byLand ? innOf(t) : waterPost(t)) ? Math.round(most * (1 - less)) : most;
}
const hasLakePort = (t: Town) =>
  t.map.key === 'comum' && doneOf(placeOf(t, 'port')) >= PORT.pier && !!t.rules.posts;
/** Loads a year more for the whole town. */
export function postExports(t: Town, people: number): number {
  if (!placeOf(t, 'port') && !placeOf(t, 'gateInn')) return 0;
  if (!portOf(t) && !innOf(t)) return 0;
  const open = POST_KINDS.filter((kind) => (kind === 'port' ? portOf(t) : innOf(t)));
  return Math.max(
    ...open.flatMap((kind) => POST_EXPORTS[kind].map((step) => (people >= step.people ? step.loads : 0))),
  );
}

// ---------- dues ----------
export const duesNow = (t: Town): Dues => t.state.freePlay?.posts?.dues ?? 'usual';
/** Has this place somebody who counts for the town: the office of a port, the scales beside the crane of a new wharf, or an inn with the scales of
 * the town? */
export const asksDues = (t: Town, b: Bld | undefined) =>
  !!b &&
  !!t.state.freePlay &&
  (b.kind === 'port'
    ? doneOf(b) >= (isWharf(t, b) && !isFromBefore(t, b) ? PORT.crane : PORT.office)
    : b.kind === 'gateInn' && doneOf(b) >= INN.scales && b.work!.answer === 'ours');
/** Coins for each load that goes over this place, in or out: for Portunus at the water, and for the town where it counts. */
export const duesAt = (t: Town, b: Bld | undefined) =>
  (b && WATER_POSTS.includes(b.kind) ? quayDues(t) : 0) + (asksDues(t, b) ? DUES_OF[duesNow(t)].coins : 0);
/** The player sets them for all places of the town at once. */
export function setDues(t: Town, dues: Dues) {
  const book = t.state.freePlay;
  if (!book?.posts && !asksDues(t, placeOf(t, 'port'))) return;
  const before = duesNow(t);
  if (before === dues) return;
  const set = (now: Dues) => {
    const { partners = [] } = book!.posts ?? {};
    book!.posts = { partners, dues: now };
    t.revision++;
  };
  set(dues);
  t.remember(() => set(before));
}

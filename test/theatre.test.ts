import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { ALL_GOODS, GOOD_DEFS, LOAD } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { councilAsk } from '../src/data/text/council';
import { SHOW_VOICES } from '../src/data/text/showVoices';
import { THEATRE_WORDS } from '../src/data/text/theatre';
import { VOICES } from '../src/data/text/voices';
import { DAY, priceOfShow, reachOfShow, SHOW_MONTHS, SHOWS, type Show, THEATRE } from '../src/data/theatre';
import { ORDERS } from '../src/data/townOrder';
import { MONTH } from '../src/data/year';
import { annalWords, areAnnals, writeYear } from '../src/sim/annals';
import { beautyAt } from '../src/sim/beauty';
import { COUNCIL_WORKS } from '../src/sim/councilWorks';
import { nameDistrict } from '../src/sim/districts';
import { countEffort } from '../src/sim/effort';
import {
  canPave,
  doorsOf,
  gapTo,
  placeProblem,
  stepsAround,
  tileAt,
  tilesIn,
  whyNot,
  xyOf,
} from '../src/sim/ground';
import { hasNeed, needsOf } from '../src/sim/homes';
import { stepWalkers } from '../src/sim/people';
import { loadTown, saveTown } from '../src/sim/save';
import {
  setShow,
  showDay,
  showOffer,
  showToday,
  showTopic,
  stepShows,
  streetHopes,
  theatreWish,
} from '../src/sim/shows';
import { theatreAt, theatreBeauty, theatreFamilies, theatreOf, theatreProgress } from '../src/sim/theatre';
import { newBuilding, Town } from '../src/sim/town';
import { answerOrder, orderOfYear, sentInTime } from '../src/sim/townOrder';
import type { Bld, Walker } from '../src/sim/types';
import { isWhole } from '../src/sim/whole';
import { stepWorks } from '../src/sim/works';
import { quietLines, topicOf } from '../src/ui/speech';
import { Books, run, runTo, SMALL, village } from './small-valley';
import { playWith } from './switches';

playWith({ theatre: true, stone: true });
const afternoon = THEATRE.afternoon;
function street() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.freePlay!.card = -1;
  t.pave(gapTo(t, new Set(tilesIn(t, 14, 27, 5)))!);
  const near = t.place('plot', 10, 25)!;
  const far = t.place('plot', 3, 22)!;
  for (const h of [near, far]) Object.assign(h, { site: 0, live: true, q: 3, floors: 4 });
  t.rebuild();
  return { t, near, far };
}
function hill() {
  const { t, near, far } = street();
  const b = t.place('theatre', 14, 27)!;
  b.site = 0;
  Object.assign(b.work!, { done: 1, running: false, ticksLeft: 0 });
  // Only what a test chooses is played.
  b.theatre!.programme = ['nothing', 'nothing', 'nothing', 'nothing'];
  t.rebuild();
  return { t, near, far, b };
}
/** People without a house belong to the town too: only their number matters here. */
const crowd = (t: Town, people: number) => {
  const families = Array.from({ length: people / 10 }, (_, i) => ({
    id: i + 1,
    floors: 1,
    month: t.month(),
  }));
  t.state.freePlay!.homeless = families;
};
// Keep the street and the families fixed for comparisons between programmes.
function walkTo(t: Town, tick: number) {
  while (t.state.tick < tick) {
    stepShows(t, ++t.state.tick % MONTH);
    stepWalkers(t);
  }
}

test('on a slope, a single family sees the statue and gets the first row only after the stage is built', () => {
  const { t, b, near } = hill();
  const tile = tileAt(t, near.x, near.y);
  expect(theatreBeauty(t, tile)).toBe(1);
  expect(theatreProgress(t)!.map((s) => s.room)).toEqual([40, 100, 200, 300]);
  expect(theatreProgress(t)!.map((s) => s.people)).toEqual([0, 700, 1100, 1500]);
  // Two homes of four floors live here, and he knows it before he pays for a hundred seats.
  expect(theatreProgress(t)!.map((s) => s.comes)).toEqual([8, 8, 8, 8]);
  expect(theatreProgress(t)![1].far).toContain('8');
  expect(theatreProgress(t)![0].far).toBe('');
  expect(t.startStage(b.id, undefined, 'stone')).toContain('700 people');
  crowd(t, 1500);
  expect(t.startStage(b.id)).not.toBe('');
  expect(t.startStage(b.id, undefined, 'stone')).toBe('');
  expect(theatreProgress(t)![1].lacks).toEqual({ stone: 5 * LOAD });
  const finish = () => {
    const stage = theatreProgress(t)![b.work!.done];
    b.work!.got = { ...stage.goods };
    b.work!.ticksLeft = 1;
    b.staffed = true;
    stepWorks(t, 0);
    expect(isWhole(t.state, t.map)).toBeTrue();
  };
  finish();
  expect(theatreBeauty(t, tile)).toBe(3);
  expect(t.startStage(b.id, undefined, 'family:0')).not.toBe('');
  Object.assign(near, { q: 4, family: 0 });
  const [family] = theatreFamilies(t);
  for (const part of ['statue', 'front'] as const) {
    expect(t.startStage(b.id, undefined, family.answer)).toBe('');
    expect(showToday(t)![part]).toBeUndefined();
    finish();
    expect(showToday(t)![part]).toBe(family.name);
    expect(t.state.freePlay!.queue.at(-1)?.text).toContain(family.name);
  }
  // The house falls back, and the family keeps its name. When it leaves town, the statue still has it.
  near.q = 2;
  expect(theatreFamilies(t)).toHaveLength(1);
  delete near.family;
  expect(theatreFamilies(t)).toHaveLength(0);
  expect(showToday(loadTown(saveTown(t)).town!)!.front).toBe(family.name);
  expect(theatreBeauty(t, tile)).toBe(5);
});

test('one afternoon, including a save during rehearsal, actual sales and the walk home', () => {
  const { t, b, near, far } = hill();
  t.pause(t.state.blds.find((h) => h.kind === 'family')!.id, true);
  const shop = t.place('goods', 13, 26)!;
  shop.site = 0;
  shop.stock.pottery = 20;
  t.rebuild();
  const tile = tileAt(t, near.x, near.y);
  expect(nameDistrict(t, 'Olive Street', [tile])).toBe('');
  expect(theatreWish(t, near)).toBe('wishes');
  expect(needsOf(t).flat()).not.toContain('theatre');
  expect(setShow(t, 3, 'play')).toBe('');
  expect(setShow(t, 4, 'play')).not.toBe('');
  expect(setShow(t, 6, 'mime')).toBe('');
  expect(t.undo()).toBeTrue();
  expect(showToday(t)!.days.map((d) => d.show)).toEqual(['play', 'nothing', 'nothing', 'nothing']);
  for (let i = 0; i < afternoon - 60; i++) t.step();
  expect(showToday(t)?.phase).toBe('rehearsing');
  // Who is on the way there speaks of it, and so does every second one in the street.
  const says = (line: readonly string[]) => {
    const guest = t.state.walkers.find((w) => w.job === 'resident' && w.show !== undefined);
    if (guest) expect(quietLines(t, guest)).toEqual([...line]);
    const home = { id: 900, job: 'resident', bld: near.id, path: [tile], i: 0, t: 0, wait: 0 } as Walker;
    expect(line).toContain(VOICES[topicOf(t, home, 1)][0]);
  };
  says(SHOW_VOICES.showBefore);
  expect(setShow(t, 3, 'nothing')).not.toBe('');
  expect(t.state.walkers.some((w) => w.job === 'resident' && w.show === afternoon)).toBeTrue();
  const other = loadTown(saveTown(t)).town!;
  expect(other).toBeTruthy();
  const before = t.state.money;
  const beauty = beautyAt(t, tile);
  for (let i = 0; i < 60; i++) {
    t.step();
    other.step();
  }
  expect(other.state).toEqual(t.state);
  const now = showToday(t)!;
  expect(now.phase).toBe('playing');
  says(SHOW_VOICES.showGlad);
  expect(now.last).toMatchObject({ locals: 8, strangers: 4, sales: 16, feeling: 'glad', hoped: true });
  expect(now.last!.districts).toContainEqual({ name: 'Olive Street', people: 4 });
  expect(now.came).toBe(12);
  expect(now.annualCost).toBe(SHOWS.play.coins / 4);
  expect(now.daysOff).toBe(1);
  expect(now.hear).toEqual([near.id]);
  expect(now.streets.length).toBeGreaterThan(0);
  expect(t.state.money).toBe(before - SHOWS.play.coins / 4 + 16);
  expect(shop.stock.pottery).toBe(16);
  // For pots that the town had bought they pay less, and then the sum is odd now and then.
  now.last!.sales = 15;
  expect(loadTown(saveTown(t)).town).toBeTruthy();
  now.last!.sales = 16;
  expect(theatreWish(t, near)).toBe('glad');
  // Eight months, and half as long again because they had hoped for a play.
  expect(near.joyUntil).toBe(afternoon + 12 * MONTH);
  expect(hasNeed(t, near, 'quiet')).toBeFalse();
  expect(hasNeed(t, far, 'quiet')).toBeTrue();
  expect(beautyAt(t, tile)).toBe(beauty - 1);
  expect(loadTown(saveTown(t)).town?.bld(b.id)?.theatre).toEqual(b.theatre);
  for (let i = 0; i < DAY; i++) t.step();
  expect(hasNeed(t, near, 'quiet')).toBeTrue();
  expect(beautyAt(t, tile)).toBe(beauty);
  expect(showToday(t)!.phase).toBe('playing');
  for (let i = DAY; i < THEATRE.stays; i++) t.step();
  Object.assign(near, { hungry: 0, got: { ...near.got, food: 3 } });
  says(SHOW_VOICES.showAfter);
  walkTo(t, 2 * MONTH);
  expect(t.state.walkers.some((w) => w.show !== undefined)).toBeFalse();
});

test('a player has time to see the evening: they come over some seconds, stay, and go one after another', () => {
  const { t, near } = hill();
  // Many doors, so that some are early and some are late.
  for (let i = 0; i < 6; i++) {
    const home = newBuilding(t.state.next++, 'plot', near.x, near.y);
    Object.assign(home, { site: 0, live: true, q: 3, floors: 4 });
    t.state.blds.push(home);
  }
  t.rebuild();
  setShow(t, 3, 'play');
  const seated = () => t.state.walkers.filter((w) => w.job === 'resident' && w.left && w.wait).length;
  const cart = () => t.state.walkers.find((w) => w.job === 'cart' && w.show !== undefined);
  walkTo(t, afternoon - THEATRE.gather);
  expect(seated()).toBe(0);
  expect(showToday(t)!.phase).toBe('rehearsing');
  walkTo(t, afternoon);
  const full = seated();
  expect(full).toBeGreaterThanOrEqual(2);
  walkTo(t, afternoon + THEATRE.stays - 1);
  expect(seated()).toBe(full);
  expect(showToday(t)!.phase).toBe('playing');
  walkTo(t, afternoon + THEATRE.stays);
  expect(showToday(t)!.phase).toBe('leaving');
  walkTo(t, afternoon + THEATRE.stays + THEATRE.leaves - 1);
  expect(seated()).toBe(0);
  // The cart goes last.
  expect(cart()!.wait).toBeGreaterThan(0);
  walkTo(t, afternoon + 2 * MONTH);
  expect(cart()).toBeUndefined();
  expect(showToday(t)!.phase).toBe('quiet');
});

test('the cart must reach the gate road in time, and only the households who arrive are counted', () => {
  for (const cut of [3, 8]) {
    const { t } = hill();
    setShow(t, 3, 'mime');
    const before = t.state.money;
    walkTo(t, 180);
    expect(showToday(t)?.phase).toBe('coming');
    expect(t.remove(tileAt(t, cut, 24))).toBeTrue();
    walkTo(t, afternoon);
    expect(showDay(t)).toBeFalse();
    expect(t.state.money).toBeGreaterThanOrEqual(before);
    expect(t.state.freePlay!.queue.at(-1)?.key).toBe('theatre-missed');
  }
  const { t } = hill();
  setShow(t, 3, 'mime');
  walkTo(t, afternoon - 55);
  t.remove(tileAt(t, 6, 24));
  walkTo(t, afternoon);
  expect(showToday(t)!.last?.locals).toBe(4);
});

test('exactly four dates, fewer people at each repeat and a full house again for a different show', () => {
  const { t } = hill();
  const before = t.state.money;
  for (const month of SHOW_MONTHS) expect(setShow(t, month, 'reading')).toBe('');
  const counts = [];
  for (let i = 0; i < 4; i++) {
    walkTo(t, afternoon + i * 3 * MONTH);
    counts.push(showToday(t)!.last!.locals);
  }
  expect(counts).toEqual([8, 5, 3, 2]);
  writeYear(t, -27);
  expect(t.state.freePlay!.annals?.at(-1)?.line).toBe('theatre');
  expect(t.state.money).toBe(before - 4 * priceOfShow('reading', 1));
  expect(setShow(t, 3, 'mime')).toBe('');
  walkTo(t, afternoon + 12 * MONTH);
  expect(showToday(t)!.last).toMatchObject({ run: 1, locals: 8, strangers: 6 });
});

test('fields rest for one day, hungry and unpaid people still go and remember less', () => {
  for (const feeling of ['hungry', 'unpaid'] as const) {
    const { t, near } = hill();
    if (feeling === 'hungry') near.hungry = 1;
    else {
      const kiln = t.place('kiln', 9, 22)!;
      kiln.site = 0;
      kiln.staffed = true;
    }
    setShow(t, 3, 'play');
    walkTo(t, afternoon);
    expect(showTopic(t)).toBe(feeling === 'hungry' ? 'showHungry' : 'showUnpaid');
    expect(near.joyUntil).toBe(afternoon + 6 * MONTH);
    const field = newBuilding(t.state.next++, 'farm', 4, 8);
    t.state.blds.push(field);
    t.rebuild();
    field.staffed = true;
    for (let i = 0; i < DAY; i++) {
      countEffort(t);
      t.state.tick++;
    }
    expect(field.effort ?? 0).toBe(0);
    countEffort(t);
    expect(field.effort).toBe(1);
  }
});

test('one hungry home among many, or one workshop that waits, does not spoil the afternoon of a town', () => {
  const { t, near } = hill();
  t.pause(t.state.blds.find((h) => h.kind === 'family')!.id, true);
  for (let i = 0; i < 12; i++) {
    const home = newBuilding(t.state.next++, 'plot', 40 + 2 * (i % 6), 50 + 2 * Math.floor(i / 6));
    t.state.blds.push(Object.assign(home, { site: 0, live: true, q: 2, floors: 4 }));
  }
  const store = Array.from({ length: 12 }, (_, i) =>
    newBuilding(t.state.next++, 'store', 40 + 3 * (i % 8), 56 + 3 * Math.floor(i / 8)),
  );
  t.state.blds.push(...store);
  const kiln = newBuilding(t.state.next++, 'kiln', 56, 50);
  t.state.blds.push(kiln);
  for (const b of [...store, kiln]) Object.assign(b, { site: 0, staffed: true });
  t.rebuild();
  for (const b of [...store, kiln]) b.staffed = true;
  near.hungry = 1;
  setShow(t, 3, 'play');
  walkTo(t, afternoon);
  expect(showToday(t)!.last!.feeling).toBe('glad');
});

test('the council weighs the children against the bakers only from 450 people on', () => {
  const { t, near, far } = street();
  const plan = theatreAt(t, 14, 27)!;
  expect(plan.hear).toEqual([near.id]);
  expect(plan.wishes).toEqual([near.id, far.id]);
  const ask = { work: 'theatre', place: tileAt(t, 14, 27) } as const;
  const { offer } = COUNCIL_WORKS.theatre;
  expect(offer(t, ask)).toBeUndefined();
  // Only the population total matters to this threshold.
  crowd(t, 360);
  expect(offer(t, ask)).toBeUndefined();
  crowd(t, 370);
  expect(offer(t, ask)?.coins).toBe(50);
  expect(councilAsk({ ...ask, member: 'herennia', nth: 0 })).toContain('Avillius');
  t.place('theatre', 14, 27);
  expect(COUNCIL_WORKS.theatre.find(t)).toEqual([]);
});

test('the council proposes a slope first, also with a short street to pave, and level ground only without one', () => {
  const { t } = street();
  crowd(t, 400);
  const place = () => COUNCIL_WORKS.theatre.find(t).map((ask) => theatreAt(t, ...xyOf(t, ask.place))!.back);
  expect(place().length).toBeGreaterThan(0);
  expect(place()).not.toContain('arches');
  // One more tile of street costs two coins more, and he hears it before he pays.
  const { find, offer } = COUNCIL_WORKS.theatre;
  for (const ask of find(t)) {
    const plan = theatreAt(t, ...xyOf(t, ask.place))!;
    expect(plan.street!.length).toBeLessThanOrEqual(COUNCIL.slope.street);
    expect(offer(t, ask)!.coins).toBe(50 + 2 * plan.street!.length);
  }
  const flat = new Town({ ...VALLEY, height: VALLEY.height.map(() => 0) }, structuredClone(t.state));
  const answer = COUNCIL_WORKS.theatre.find(flat);
  expect(answer.length).toBeGreaterThan(0);
  expect(COUNCIL_WORKS.theatre.offer(flat, answer[0])!.coins).toBe(90);
});

test('a greater house draws from further away, and each stage says honestly how many live near enough today', () => {
  const { t, b } = hill();
  const steps = (h: Bld) => {
    const walk = stepsAround(t, doorsOf(t, b), 1000);
    return Math.min(...doorsOf(t, h).map((d) => walk.get(d) ?? Infinity));
  };
  // A long street, and one home at its end: too far for a slope, near enough for a great house.
  const { size } = t.map;
  const ends = Array.from({ length: size * size }, (_, tile) => tile).filter((tile) => canPave(t, tile));
  let far: Bld | undefined;
  for (const end of ends.filter((_, i) => i % 89 === 0)) {
    const road = gapTo(t, new Set([end]));
    if (!road || road.length < 55 || road.length > 75) continue;
    t.pave(road);
    const [x, y] = xyOf(t, end);
    far = Object.assign(newBuilding(t.state.next++, 'plot', x, y), { site: 0, live: true, q: 3, floors: 5 });
    t.state.blds.push(far);
    t.rebuild(true);
    if (steps(far) > reachOfShow('play', 1) && steps(far) <= reachOfShow('play', 4)) break;
    t.state.blds.pop();
    far = undefined;
    t.undo();
  }
  expect(far).toBeDefined();
  const comes = theatreProgress(t)!.map((stage) => stage.comes);
  expect(comes[0]).toBe(8);
  expect(comes[3]).toBe(13);
  // And he comes in time, on foot from his own door.
  Object.assign(b.work!, { done: 4 });
  Object.assign(b.theatre!, { seats: 'wood', statue: 'actor', front: 'street' });
  setShow(t, 3, 'play');
  t.state.freePlay!.homeless = [];
  const day = afternoon + 12 * MONTH;
  t.state.tick = day - THEATRE.booking - DAY;
  walkTo(t, day);
  expect(showToday(t)!.last).toMatchObject({ locals: 13 });
});

test('a guest pays more for a pot than any merchant, so a show never makes the town poorer by selling', () => {
  for (const good of ['pottery', 'grain'] as const)
    expect(THEATRE.stall[good]).toBeGreaterThan(GOOD_DEFS[good].sells! / LOAD);
});

test('on level ground people first sit on a bank of earth, and the arches come with the seats', () => {
  const { t, near } = street();
  const plan = theatreAt(t, 9, 19)!;
  expect(plan.back).toBe('arches');
  expect(plan.saves).toBe('');
  expect(plan.arches).toMatchObject({
    coins: 1290,
    months: 10,
    goods: { stone: 10 * LOAD, wood: 6 * LOAD, pottery: LOAD },
  });
  expect(plan.slope).toMatchObject({ coins: 950, months: 6 });
  expect(theatreAt(t, 14, 27)!.saves).toBe('The hill saves 340 coins, 6 loads of stone and 4 months.');
  const b = t.place('theatre', 9, 19)!;
  b.site = 0;
  const stage = (n: number) => theatreProgress(t)![n];
  // Hands and a few coins are enough for the first afternoon.
  expect(stage(0)).toMatchObject({ coins: 90, lacks: {} });
  t.rebuild();
  expect(b.staffed).toBeTrue();
  for (let n = 0; n < 2 * MONTH; n++) stepWorks(t, n % MONTH);
  expect(b.work!.done).toBe(1);
  const close = tileAt(t, near.x, near.y);
  expect(theatreBeauty(t, close)).toBe(1);
  crowd(t, 700);
  expect(t.startStage(b.id, undefined, 'wood')).toBe('');
  expect(stage(1).lacks).toEqual({ stone: 6 * LOAD, wood: 4 * LOAD });
  b.work!.got = { stone: 6 * LOAD, wood: 4 * LOAD };
  b.work!.ticksLeft = 1;
  t.rebuild();
  stepWorks(t, 0);
  expect(b.work!.done).toBe(2);
  // Two for the seats, one for the shade below them.
  expect(theatreBeauty(t, close)).toBe(3);
  expect(theatreBeauty(t, tileAt(t, 10, 30))).toBe(2);
  expect(isWhole(t.state, t.map)).toBeTrue();
  // Half a theatre may stand for years without a show.
  b.theatre!.programme = ['nothing', 'nothing', 'nothing', 'nothing'];
  for (let n = 0; n < 36 * MONTH; n++) t.step();
  expect(b.work!.done).toBe(2);
  expect(theatreBeauty(t, close)).toBe(3);
  expect(showToday(t)?.last).toBeUndefined();
  expect(isWhole(t.state, t.map)).toBeTrue();
});

test('the street hopes for something, and says why; what it hoped for brings more guests and stays longer', () => {
  const { t, near } = hill();
  t.pause(t.state.blds.find((h) => h.kind === 'family')!.id, true);
  const { wall } = t.state.freePlay!;
  t.state.freePlay!.annals = [{ year: -28, people: 5000, coins: 0, sold: 0, line: 'first' }];
  expect(streetHopes(t).show).toBe('play');
  // In a calm time it is what they have not had for the longest.
  const past = (shows: Show[]) => shows.map((show, i) => ({ show, tick: afternoon + 3 * i * MONTH }));
  const { theatre } = theatreOf(t)!;
  theatre!.past = past(['play', 'mime']);
  expect(streetHopes(t).show).toBe('reading');
  theatre!.past = past(['play', 'mime', 'reading', 'play']);
  expect(streetHopes(t).show).toBe('mime');
  delete theatre!.past;
  t.state.freePlay!.annals = [{ year: -28, people: 10, coins: 0, sold: 0, line: 'first' }];
  expect(streetHopes(t).show).toBe('reading');
  wall.push({ key: 'foodLast', kind: 'important', text: '', tick: 0 });
  expect(streetHopes(t).show).toBe('mime');
  const [mime, play] = (['mime', 'play'] as const).map((show) => showOffer(t, 3, show)!);
  expect(mime).toMatchObject({ isHoped: true, joy: 6, guests: 9 });
  expect(mime.hopes).not.toBe('');
  expect(play).toMatchObject({ isHoped: false, joy: 8, guests: 3, hopes: '' });
  setShow(t, 3, 'mime');
  walkTo(t, DAY);
  // What changes on the road does not change the hope of the day on which they were called.
  wall.length = 0;
  walkTo(t, afternoon);
  expect(showToday(t)!.last).toMatchObject({ hoped: true, strangers: 9 });
  expect(near.joyUntil).toBe(afternoon + 6 * MONTH);
  expect(loadTown(saveTown(t)).town).toBeTruthy();
});

test('the street chooses two days a year by itself, pays only when it can, and the player may take over a day', () => {
  const { t } = street();
  const plan = theatreAt(t, 14, 27)!;
  // He knows the price of such a year before he pays for the slope.
  expect(plan.year).toEqual({ days: 2, upTo: priceOfShow('play', 1) + priceOfShow('mime', 1) });
  const b = t.place('theatre', 14, 27)!;
  b.site = 0;
  Object.assign(b.work!, { done: 1, running: false, ticksLeft: 0 });
  t.pause(t.state.blds.find((h) => h.kind === 'family')!.id, true);
  const september = () => showToday(t)!.days[2];
  expect(showToday(t)!.days.map(({ choice }) => choice)).toEqual(['nothing', 'nothing', 'street', 'street']);
  expect(showToday(t)!.annualCost).toBe(plan.year.upTo);
  expect(september()).toMatchObject({ choice: 'street', show: 'play', booked: false });
  // Each reason not to pay, and none of them outlives its cause.
  const { money } = t.state;
  t.state.money = 100;
  expect(september()).toMatchObject({ show: 'nothing', coins: 0, waits: 'coins' });
  t.state.money = money;
  const home = t.state.blds.find((h) => h.kind === 'plot')!;
  home.hungry = 1;
  expect(september().waits).toBe('hungry');
  home.hungry = 0;
  const gateStreet = tileAt(t, 6, 24);
  t.remove(gateStreet);
  expect(september().waits).toBe('road');
  t.undo();
  expect(september().waits).toBeUndefined();
  // He takes over December, and gives it back.
  expect(setShow(t, 12, 'reading')).toBe('');
  expect(showToday(t)!.days[3]).toMatchObject({ choice: 'reading', show: 'reading' });
  expect(t.undo()).toBeTrue();
  expect(showToday(t)!.days[3].choice).toBe('street');
  walkTo(t, afternoon + 6 * MONTH - 100);
  expect(september()).toMatchObject({ booked: true, show: 'play' });
  const copy = loadTown(saveTown(t)).town!;
  for (const one of [t, copy]) walkTo(one, afternoon + 9 * MONTH);
  expect(copy.state.blds).toEqual(t.state.blds);
  expect(b.theatre!.past!.map(({ show }) => show)).toEqual(['play', 'mime']);
  expect(b.theatre!.last!.hoped).toBeTrue();
  // In a bad autumn nobody is called, nobody pays, and nobody complains about players who never came.
  home.hungry = 1;
  const before = t.state.money;
  walkTo(t, afternoon + 21 * MONTH);
  expect(b.theatre!.shown).toBe(2);
  expect(t.state.money).toBe(before);
  expect(t.state.freePlay!.queue.some(({ key }) => key === 'theatre-missed')).toBeFalse();
});

test('Undo of the whole year leaves a day with players on the road, and takes back nothing before it', () => {
  const { t, b } = hill();
  const farmStreet = tileAt(t, 6, 25);
  expect(t.pave([farmStreet])).toBeTrue();
  t.beginStroke();
  for (const month of [3, 6, 9, 12]) setShow(t, month, month > 6 ? 'street' : 'mime');
  t.endStroke();
  walkTo(t, afternoon - 100);
  expect(showToday(t)!.days[0].booked).toBeTrue();
  t.undo();
  expect(b.theatre!.programme).toEqual(['mime', 'nothing', 'nothing', 'nothing']);
  expect(t.state.roads[farmStreet]).toBe(1);
  t.undo();
  expect(t.state.roads[farmStreet]).toBe(0);
});

test('the book of the year keeps the show, the visitors and the district, also when the town forgets them', () => {
  const { t, b, near } = hill();
  nameDistrict(t, 'Olive Street', [tileAt(t, near.x, near.y)]);
  setShow(t, 3, 'mime');
  walkTo(t, afternoon);
  writeYear(t, -27);
  const page = () => t.state.freePlay!.annals!.at(-1)!;
  const words = annalWords(page());
  expect(page()).toMatchObject({ line: 'theatre', show: { kind: 'mime', district: 'Olive Street' } });
  expect(words).toContain('Olive Street');
  delete b.theatre!.last;
  t.state.freePlay!.districts = [];
  expect(annalWords(page())).toBe(words);
  // A page from before this rule has the old sentence.
  expect(annalWords({ line: 'theatre', year: -27 })).not.toBe('');
  const wrong = structuredClone(t.state.freePlay!.annals!);
  expect(areAnnals(wrong)).toBeTrue();
  Object.assign(wrong[0].show!, { kind: 'war' });
  expect(areAnnals(wrong)).toBeFalse();
});

test('one click and one payment: people sit on the grass without a second step, and one Undo gives it all back', () => {
  const { t } = street();
  const { money } = t.state;
  t.state.money = t.creditLimit + 49;
  expect(placeProblem(t, 'theatre', 14, 27)).toBe('money');
  expect(whyNot(t, 'theatre', 14, 27)).toContain('50');
  expect(t.place('theatre', 14, 27)).toBeNull();
  t.state.money = money;
  const b = t.place('theatre', 14, 27)!;
  expect(t.state.money).toBe(money - 50);
  expect(b.work).toMatchObject({ done: 0, running: true, ticksLeft: MONTH });
  // The stage waits for the ground, also in a save.
  for (let i = 0; i < 100; i++) t.step();
  expect(b.site).toBeGreaterThan(0);
  expect(b.work!.ticksLeft).toBe(MONTH);
  expect(loadTown(saveTown(t)).town?.state.blds).toEqual(t.state.blds);
  expect(t.startStage(b.id)).not.toBe('');
  const now = t.state.money;
  expect(t.undo()).toBeTrue();
  expect(theatreOf(t)).toBeUndefined();
  expect(t.state.money).toBe(now + 50);
  // And without Undo it is ready in six weeks, with nobody in the panel.
  const again = t.place('theatre', 14, 27)!;
  for (let i = 0; i < 2 * MONTH; i++) t.step();
  expect(again.work).toMatchObject({ done: 1, running: false });
});

test('before he pays he reads how full it gets, and that is how full it gets', () => {
  const { t } = hill();
  for (const month of SHOW_MONTHS) setShow(t, month, 'reading');
  for (let i = 0; i < 6; i++) {
    const day = afternoon + i * 3 * MONTH;
    // Before the troupe is called.
    walkTo(t, Math.max(1, day - THEATRE.booking - 1));
    const offer = showOffer(t, SHOW_MONTHS[i % 4], 'reading')!;
    expect(offer.says).toBe(THEATRE_WORDS.fills[Math.min(i, 3)]);
    walkTo(t, day);
    expect(showToday(t)!.last).toMatchObject({ run: offer.run, locals: offer.fills });
  }
  // Another kind is new, and so is the same one after a year.
  expect(showOffer(t, 9, 'play')!.run).toBe(1);
  setShow(t, 3, 'nothing');
  for (const month of SHOW_MONTHS) setShow(t, month, 'nothing');
  walkTo(t, t.state.tick + 13 * MONTH);
  expect(showOffer(t, 9, 'reading')!.run).toBe(1);
});

test('Lyde tells something new at each visit, she is free by her own coins, and nothing of it pays the player', () => {
  const { arrives, actorCard } = THEATRE_WORDS;
  for (const line of arrives) expect(line.split(' ').length, line).toBeLessThanOrEqual(25);
  const { t, b } = hill();
  setShow(t, 3, 'play');
  setShow(t, 9, 'mime');
  const told: string[] = [];
  let paid = 0;
  for (let i = 0; i < 13; i++) {
    const before = t.state.money;
    walkTo(t, afternoon + i * 6 * MONTH);
    told.push(t.state.freePlay!.queue.filter(({ key }) => key === 'theatre-arrived').at(-1)!.text);
    paid = before - t.state.money;
    expect(actorCard.about(b.theatre!.shown!).includes('not free')).toBe(i < 11);
  }
  expect(new Set(told).size).toBe(13);
  expect(told[11]).toContain('is free');
  // The thirteenth play costs what the first one did.
  expect(paid).toBe(priceOfShow('play', 1));
});

test('an order of a partner and the shows of the same months do not take from each other', () => {
  const t = village('freePlay');
  t.setTrade('pisae', 'grain', { kind: 'buy', loads: 20 });
  runTo(t, 3);
  run(t, ORDERS.asksAt);
  answerOrder(t, true);
  const plain = new Town(t.map, structuredClone(t.state));
  let place: Bld | null = null;
  for (let i = 0; i < SMALL.size ** 2 && !place; i++) place = t.place('theatre', ...xyOf(t, i));
  place!.site = 0;
  Object.assign(place!.work!, { done: 1, running: false, ticksLeft: 0 });
  for (const month of SHOW_MONTHS) setShow(t, month, 'mime');
  t.rebuild();
  const books = new Books(t, ALL_GOODS);
  const before = orderOfYear(t)!;
  let sales = 0;
  let shows = 0;
  let seen = 0;
  // From March to October: two shows, and carts for the order between them.
  const end = t.state.tick + 7 * MONTH;
  while (t.state.tick < end) {
    books.run(MONTH / 4);
    for (let i = 0; i < MONTH / 4; i++) plain.step();
    const last = place!.theatre!.last;
    if (last && last.tick !== seen) {
      seen = last.tick;
      shows++;
      sales += last.sales;
      expect(isWhole(JSON.parse(JSON.stringify(t.state)), t.map)).toBeTrue();
    }
    for (const good of ALL_GOODS) {
      const { there, should } = books.check(good);
      expect(there).toBeCloseTo(should, 5);
    }
  }
  expect(shows).toBe(2);
  expect(sales).toBeGreaterThan(0);
  // What guests buy at a stall is no part of an order: the partner gets the same loads, in time.
  const other = plain.state.freePlay!;
  expect(t.state.freePlay!.ruined).toBe(other.ruined);
  expect(sentInTime(t, before)).toBe(sentInTime(plain, before));
  expect(sentInTime(t, before)).toBeGreaterThan(0);
});

test('a cancelled afternoon, demolition and a damaged travelling party leave no phantom audience', () => {
  const { t, b } = hill();
  setShow(t, 3, 'reading');
  walkTo(t, 100);
  const saved = saveTown(t);
  for (const change of [{ party: 100 }, { show: afternoon + 1 }, { place: 11111 }, { carry: 'grain' }]) {
    const copy = JSON.parse(saved);
    const visitor = copy.state.walkers.find((w: { party?: number }) => w.party);
    Object.assign(visitor, change);
    expect(loadTown(JSON.stringify(copy)).town).toBeNull();
  }
  const town = loadTown(saved).town!;
  expect(town.remove(tileAt(town, b.x, b.y))).toBeTrue();
  expect(town.state.walkers.some((w) => w.show !== undefined)).toBeFalse();
  expect(isWhole(town.state, town.map)).toBeTrue();
  t.pause(b.id, true);
  const before = t.state.money;
  walkTo(t, afternoon + MONTH);
  expect(showToday(t)?.last).toBeUndefined();
  expect(t.state.money).toBe(before);
  expect(t.state.walkers.some((w) => w.show !== undefined)).toBeFalse();
});

test('wood comes from an open store by cart and its load belongs to just one bill', () => {
  const { t, b } = hill();
  const store = t.place('store', 9, 21)!;
  store.site = 0;
  store.stock.wood = 4 * LOAD;
  t.pause(t.state.blds.find((h) => h.kind === 'family')!.id, true);
  crowd(t, 700);
  expect(t.startStage(b.id, undefined, 'wood')).toBe('');
  const bill = () => theatreProgress(t)![1];
  expect(bill().shortInTown).toEqual({});
  expect(bill().lacks).toEqual({ wood: 4 * LOAD });
  for (let i = 0; i < 100 && !t.state.walkers.some((w) => w.bld === b.id && w.carry === 'wood'); i++)
    t.step();
  expect(t.state.walkers.some((w) => w.bld === b.id && w.carry === 'wood')).toBeTrue();
  expect(bill().shortInTown).toEqual({});
  for (let i = 0; i < 2 * MONTH && bill().lacks.wood; i++) t.step();
  expect(bill().lacks).toEqual({});
  expect(store.stock.wood ?? 0).toBe(0);
  expect(b.work!.got.wood).toBe(4 * LOAD);
  expect(isWhole(t.state, t.map)).toBeTrue();
});

test('a named family gets the first invitation even though their house is further away', () => {
  for (const front of [0, 'street'] as const) {
    const { t, b, near, far } = hill();
    Object.assign(far, { family: 0, q: 4 });
    near.q = 2;
    Object.assign(b.theatre!, { seats: 'wood', statue: 'actor', front });
    b.work!.done = 4;
    setShow(t, 3, 'play');
    walkTo(t, DAY);
    expect(t.state.walkers.find((w) => w.party)?.bld).toBe(front === 0 ? far.id : near.id);
  }
});

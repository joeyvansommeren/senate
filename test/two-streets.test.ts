import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { MONTH } from '../src/data/year';
import { buildDesign } from '../src/sim/beautyBuildings';
import { proposeSquare } from '../src/sim/beautyPlans';
import { honours } from '../src/sim/beautySites';
import {
  callCouncil,
  councilOf,
  doCouncilWork,
  offerOf,
  refuseCouncil,
  stepCouncil,
} from '../src/sim/council';
import { missingNeeds, nameFamily } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import { isStreetVote, streetAt, streetPair } from '../src/sim/twoStreets';
import { streetTown } from './two-streets-town';

test('one existing sitting has two streets, with a different case for each', () => {
  const t = streetTown();
  const book = t.state.freePlay!,
    c = book.council!;
  expect(isStreetVote(t, c), JSON.stringify(c)).toBe(true);
  expect(book.queue.filter((n) => n.key.startsWith('council-asked'))).toHaveLength(1);
  const [one, two] = c.asks.map((a) => streetAt(t, a.place)!);
  expect(one.doors.length).toBeGreaterThan(two.doors.length);
  expect(two.pleasant).toBeGreaterThan(one.pleasant);
  expect(one.fine).toBeGreaterThan(two.fine);
  expect(one.doors.some(({ id }) => two.doors.some((d) => d.id === id))).toBe(false);
  for (const a of [one, two]) {
    expect(a.family).toBeDefined();
    expect(t.bld(a.home)?.family).toBe(a.family);
  }
  expect(loadTown(saveTown(t)).town?.state.freePlay?.council).toEqual(c);
});

test('when two large streets have six doors, the fuller houses get a hearing', () => {
  const t = streetTown(false);
  const [first, second] = streetPair(t)!;
  expect(first.doors).toHaveLength(6);
  for (const { id } of second.doors) Object.assign(t.bld(id)!, { floors: 4, q: 3 });
  const [fuller, other] = streetPair(t)!;
  expect(fuller.doors).toHaveLength(6);
  expect(fuller.doors.filter(({ id }) => t.bld(id)!.floors === 4)).toHaveLength(second.doors.length);
  expect(other.fine).toBeGreaterThan(fuller.fine);
});

test('one more delivery is a different case from a whole missing round of services', () => {
  const t = streetTown();
  const place = councilOf(t)!.asks[1].place;
  const street = streetAt(t, place)!;
  const home = t.bld(street.doors.at(-1)!.id)!;
  t.state.blds.find((b) => b.kind === 'conduit')!.work!.done = 2;
  const fountain = t.place('fountain', home.x, 23)!;
  Object.assign(home.at, { water: fountain.id, shrine: 1, baths: 1 });
  Object.assign(home.got, { food: 1, watch: 1 });
  Object.assign(home, { cloth: 12, meals: ['bread', 'bread', 'fish'] });
  expect(missingNeeds(t, home, 3)).toEqual(['goods', 'pleasant']);
  expect(streetAt(t, place)).toMatchObject({ ready: 0, oneMore: 1 });
  home.got.goods = 1;
  expect(streetAt(t, place)).toMatchObject({ ready: 1, oneMore: 0 });
});

test('one answer, one bill, Undo restores the vote and cancels the visit', () => {
  const t = streetTown();
  const c = councilOf(t)!;
  const money = t.state.money,
    count = t.state.freePlay!.pieces!.length;
  const offer = offerOf(t, c.asks[1])!;
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  const wood = store.stock.wood!;
  const rights = honours(t);
  const workers = { ...t.state.freePlay!.pay };
  refuseCouncil(t);
  expect(t.state.freePlay!.twoStreets?.waiting).toBeUndefined();
  expect(doCouncilWork(t, 1)).toBe('');
  expect(t.state.freePlay!.twoStreets?.waiting?.place).toBe(c.asks[0].place);
  expect(t.state.money).toBe(money - offer.coins);
  expect(store.stock.wood).toBe(wood - 8);
  expect(honours(t)).toEqual(rights);
  expect(t.state.freePlay!.pay).toEqual(workers);
  doCouncilWork(t, 0);
  expect(t.state.money).toBe(money - offer.coins);
  expect(t.undo()).toBe(true);
  expect(t.state.freePlay!.twoStreets?.waiting).toBeUndefined();
  expect(t.state.money).toBe(money);
  expect(store.stock.wood).toBe(wood);
  expect(honours(t)).toEqual(rights);
  expect(t.state.freePlay!.pieces!.length).toBe(count);
  t.state.tick += 20;
  stepCouncil(t);
  expect(c.state).toBe('asked');
  expect(doCouncilWork(t, 0)).toBe('');
  expect(t.state.freePlay!.twoStreets?.waiting?.place).toBe(c.asks[1].place);
});

test('Undo after the council has moved on cannot cancel the promised visit', () => {
  const t = streetTown();
  const book = t.state.freePlay!;
  expect(doCouncilWork(t, 1)).toBe('');
  const waiting = book.twoStreets!.waiting!;
  t.state.tick += MONTH;
  stepCouncil(t);
  expect(callCouncil(t)).toBe(true);
  const newVote = structuredClone(book.council);
  expect(t.undo()).toBe(true);
  expect(book.council).toEqual(newVote);
  expect(book.twoStreets!.waiting).toEqual(waiting);
  t.state.tick = (waiting.month + COUNCIL.returnAfter) * MONTH;
  stepCouncil(t);
  expect(book.queue.filter((n) => n.key === 'street-return')).toHaveLength(1);
});

test('a later meeting and a reload do not replace the street that waited', () => {
  const original = streetTown();
  expect(doCouncilWork(original, 0)).toBe('');
  const waited = original.state.freePlay!.twoStreets!.waiting!;
  const t = loadTown(saveTown(original)).town!;
  expect(t.state.freePlay!.twoStreets!.waiting).toEqual(waited);
  const book = t.state.freePlay!;
  t.state.tick += MONTH;
  stepCouncil(t);
  expect(book.council!.state).toBe('done');
  expect(callCouncil(t)).toBe(true);
  expect(isStreetVote(t, book.council!)).toBe(false);
  expect(loadTown(saveTown(t)).town?.state.freePlay?.twoStreets?.waiting).toEqual(waited);
  t.bld(waited.home)!.q = 3;
  t.state.tick = (waited.month + COUNCIL.returnAfter) * MONTH - 20;
  stepCouncil(t);
  expect(book.twoStreets!.waiting).toBeDefined();
  t.state.tick += 20;
  stepCouncil(t);
  stepCouncil(t);
  const reports = book.queue.filter((n) => n.key === 'street-return');
  expect(reports).toHaveLength(1);
  expect(reports[0].text).toContain('Our house is Comfortable now.');
  expect(book.twoStreets!.waiting).toBeUndefined();
});

test('the family that followed cannot sign the old letter', () => {
  const t = streetTown();
  doCouncilWork(t, 0);
  const book = t.state.freePlay!;
  const waiting = book.twoStreets!.waiting!;
  const home = t.bld(waiting.home)!;
  delete home.family;
  nameFamily(t, home);
  expect(home.family).not.toBe(waiting.family);
  t.state.tick += COUNCIL.returnAfter * MONTH;
  stepCouncil(t);
  const report = book.queue.find((n) => n.key === 'street-return')!;
  expect(report.text).not.toContain('“');
  expect(report.text).toContain('have left');
  expect(report.place).toBe(waiting.place);
});

test('a rebuilt home is not an empty door in the letter', () => {
  const t = streetTown();
  expect(doCouncilWork(t, 1)).toBe('');
  const book = t.state.freePlay!;
  const { doors, home } = book.twoStreets!.waiting!;
  const old = t.bld(doors.find((d) => d.id !== home)!.id)!;
  expect(t.remove(old.y * t.map.size + old.x)).toBe(true);
  const next = t.place('plot', old.x, old.y)!;
  expect(next.id).not.toBe(old.id);
  Object.assign(next, { site: 0, live: true, floors: 1 });
  t.state.tick += COUNCIL.returnAfter * MONTH;
  stepCouncil(t);
  const reply = book.queue.find((n) => n.key === 'street-return')!;
  expect(reply.text).not.toContain('empty');
  expect(reply.text).toContain('1 family has left.');
});

test('if the mayor builds the other square, the waiting doors report the better view', () => {
  const t = streetTown();
  const book = t.state.freePlay!;
  const second = book.council!.asks[1];
  expect(doCouncilWork(t, 0)).toBe('');
  const waiting = book.twoStreets!.waiting!;
  expect(buildDesign(t, proposeSquare(t, second.place, second.to!, 'shaded'))).toHaveLength(9);
  t.state.tick += COUNCIL.returnAfter * MONTH;
  stepCouncil(t);
  const report = book.queue.find((n) => n.key === 'street-return')!;
  expect(report.text).toContain(`${waiting.doors.length} homes have a better view`);
});

test('a change at the other site must not take payment for the first', () => {
  const t = streetTown();
  const book = t.state.freePlay!;
  const [first, second] = book.council!.asks;
  expect(buildDesign(t, { pieces: [{ kind: 'urn', tile: second.place }], roads: [] })).toHaveLength(1);
  const money = t.state.money;
  expect(offerOf(t, first)?.why).toBe('');
  expect(doCouncilWork(t, 0)).not.toBe('');
  expect(t.state.money).toBe(money);
  t.state.tick += MONTH;
  stepCouncil(t);
  expect(book.council!.state).toBe('quiet');
  expect(book.twoStreets?.waiting).toBeUndefined();
});

test('more doors must still mean more people when the mayor comes back', () => {
  const t = streetTown();
  const c = councilOf(t)!;
  const [large, small] = c.asks.map((a) => streetAt(t, a.place)!);
  expect(large.people).toBeGreaterThan(small.people);
  for (const { id } of small.doors) Object.assign(t.bld(id)!, { floors: 4, q: 3 });
  expect(streetAt(t, small.place)!.people).toBeGreaterThan(large.people);
  const before = saveTown(t);
  expect(doCouncilWork(t, 0)).not.toBe('');
  expect(saveTown(t)).toBe(before);
});

test('no extra meeting, no garden during hunger and no repeat within three years', () => {
  for (const reason of ['no work', 'hunger', 'recent garden', 'before first meeting']) {
    const t = streetTown(false);
    const book = t.state.freePlay!;
    const c = book.council!;
    if (reason === 'no work') {
      c.state = 'quiet';
      t.state.money = 0;
    }
    if (reason === 'hunger') for (const b of t.state.blds) if (b.live) b.hungry = 1;
    if (reason === 'recent garden')
      c.asked = [{ member: 'herennia', work: 'garden', month: t.month() - COUNCIL.rich.after }];
    if (reason === 'before first meeting') c.met = -1;
    stepCouncil(t);
    expect(isStreetVote(t, c), reason).toBe(false);
    expect(book.twoStreets).toEqual({});
    if (reason === 'no work') expect(book.queue).toHaveLength(0);
    if (reason === 'hunger') {
      // This row has no granary for a food shop. It must not get a garden in its place.
      expect(c.state).toBe('quiet');
      expect(c.asks).toEqual([]);
    }
  }
});

test('a neighbour can finish asking before the two streets speak or return after Undo', () => {
  const t = streetTown(false);
  const book = t.state.freePlay!;
  const c = book.council!;
  const asked = t.month();
  const favour = { id: 'winter', state: 'asked', asked, due: asked + 6, wants: 5 } as const;
  book.favours = { now: favour, past: [] };
  stepCouncil(t);
  expect(book.twoStreets).toEqual({});
  expect(book.queue).toHaveLength(0);
  delete book.favours.now;
  t.state.tick += MONTH;
  stepCouncil(t);
  expect(isStreetVote(t, c)).toBe(true);
  expect(doCouncilWork(t, 0)).toBe('');
  book.favours.now = favour;
  expect(t.undo()).toBe(true);
  t.state.tick += 20;
  stepCouncil(t);
  expect(c.state).toBe('taken');
  expect(book.twoStreets!.waiting).toBeUndefined();
  delete book.favours.now;
  stepCouncil(t);
  expect(c.state).toBe('asked');
  expect(isStreetVote(t, c)).toBe(true);
  expect(doCouncilWork(t, 1)).toBe('');
  expect(book.twoStreets!.waiting?.place).toBe(c.asks[0].place);
});

test('building at the second site by hand is an answer for that street alone', () => {
  const t = streetTown();
  const book = t.state.freePlay!;
  const c = book.council!;
  const [first, second] = c.asks;
  const store = t.state.blds.find((h) => h.kind === 'store')!;
  store.stock.wood = offerOf(t, second)!.goods.wood!;
  const built = buildDesign(t, proposeSquare(t, second.place, second.to!, 'shaded'))!;
  expect(store.stock.wood ?? 0).toBe(0);
  const after = t.state.money;
  t.state.tick += 20;
  stepCouncil(t);
  expect(c.state).toBe('taken');
  expect(c.chosen).toBe(1);
  expect(c.made).toEqual(built.map((p) => p.id));
  expect(book.twoStreets!.waiting?.place).toBe(first.place);
  expect(t.state.money).toBe(after);
  t.undo();
  stepCouncil(t);
  expect(c.state).toBe('asked');
  expect(book.twoStreets!.waiting).toBeUndefined();
});

test('the paired vote leaves the yearly meeting to the usual wishes', () => {
  const town = streetTown(false);
  town.state.tick += 12 * MONTH;
  stepCouncil(town);
  const c = councilOf(town)!;
  expect(c.state).toBe('asked');
  expect(isStreetVote(town, c)).toBe(false);
  expect(town.state.freePlay!.twoStreets).toEqual({});
});

test('until the report the council still meets each year but makes no extra demand on a full chest', () => {
  const t = streetTown();
  const book = t.state.freePlay!;
  expect(doCouncilWork(t, 0)).toBe('');
  t.state.tick += MONTH;
  stepCouncil(t);
  expect(book.council!.state).toBe('done');
  book.queue.length = 0;
  t.state.money = 5000;
  t.state.tick += (COUNCIL.rich.after - 1) * MONTH;
  const control = loadTown(saveTown(t)).town!;
  delete control.state.freePlay!.twoStreets;
  stepCouncil(control);
  expect(councilOf(control)!.state).toBe('asked');
  stepCouncil(t);
  expect(book.council!.state).toBe('done');
  t.state.tick = (book.council!.since + 12) * MONTH + COUNCIL.sitsAt;
  stepCouncil(t);
  expect(book.council!.state).toBe('asked');
  expect(book.twoStreets!.waiting).toBeDefined();
});

test('one street appearing on both sides can never collect payment', () => {
  const t = streetTown();
  const c = councilOf(t)!;
  Object.assign(c.asks[1], { place: c.asks[0].place, to: c.asks[0].to });
  const money = t.state.money;
  expect(doCouncilWork(t, 0)).not.toBe('');
  expect(t.state.money).toBe(money);
  expect(t.state.freePlay!.twoStreets?.waiting).toBeUndefined();
});

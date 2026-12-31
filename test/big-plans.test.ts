// What the tools, the cards, the sign writer and the council ask about the great works of a bigger town.
import { expect, test } from 'bun:test';
import { FIRST_PIPE_TAKES, HALL } from '../src/data/bigTown';
import { VALLEY } from '../src/data/maps';
import { TROUBLE } from '../src/data/text';
import { aqueductLine, firstPipeSaves, springOffers, springsOf, waterAt } from '../src/sim/aqueduct';
import {
  canOffer,
  hallPlan,
  isNews,
  LARGE_KINDS,
  sparedShops,
  waterLeft,
  whatHelps,
} from '../src/sim/bigPlans';
import { stepFreePlay } from '../src/sim/freePlay';
import { placeProblem, tileAt, waterUsed } from '../src/sim/ground';
import { trouble } from '../src/sim/staff';
import { tools } from '../src/sim/story';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { stagesOf } from '../src/sim/works';
import { playWith } from './switches';
import { elbow } from './towns';

const sorted = (list: number[]) => [...list].sort((a, b) => a - b);

playWith({ bigTown: true });

function put(t: Town, kind: Kind, x: number, y: number): Bld {
  const b = t.place(kind, x, y);
  if (!b) throw new Error(`${kind} ${x} ${y}: ${placeProblem(t, kind, x, y)}`);
  b.site = 0;
  t.rebuild();
  return b;
}
/** The main street, a ready old channel, and so many homes of this quality with three floors each. */
function town(homes = 10, q = 2) {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 20000;
  t.pave(elbow(t, 2, 24, 44, 24));
  t.bld(2)!.work!.done = 3;
  const all = Array.from({ length: homes }, (_, i) => put(t, 'plot', 14 + 2 * (i % 15), i < 15 ? 22 : 25));
  for (const h of all) Object.assign(h, { live: true, q, floors: 3, hungry: -1000 });
  t.rebuild();
  return { t, homes: all };
}
const round = (t: Town, from: number, to: number) => {
  const tiles = elbow(t, from, 24, to, 24);
  return t.addBeat([...tiles, ...tiles.slice(1, -1).reverse()])!;
};

test('each tool comes when it makes sense, and stays when that has passed', () => {
  const { t, homes } = town(20);
  expect(LARGE_KINDS.filter((kind) => tools(t).includes(kind))).toEqual([]);
  for (const h of homes) h.floors = 6;
  expect(canOffer(t, 'marketHall')).toBe(true);
  expect(canOffer(t, 'aqueduct')).toBe(false);
  // Eight fountains take 32 of the 40.
  t.pave(elbow(t, 25, 24, 25, 27));
  t.pave(elbow(t, 25, 27, 36, 27));
  for (let i = 0; i < 8; i++) put(t, 'fountain', 27 + i, 26);
  expect(waterLeft(t)).toBe(8);
  expect(isNews(t, 'aqueduct')).toBe(true);
  // The baths want more water than there is.
  expect(canOffer(t, 'largeBaths')).toBe(false);
  stepFreePlay(t, 1);
  expect(t.state.freePlay!.seen).toContain('aqueduct');
  t.remove(tileAt(t, 27, 26));
  expect(isNews(t, 'aqueduct')).toBe(false);
  expect(tools(t)).toContain('aqueduct');
  // The last stage of the old channel is cheaper.
  const other = town(4).t;
  other.bld(2)!.work!.done = 2;
  for (let i = 0; i < 2; i++) put(other, 'fountain', 14 + i, 25);
  expect(canOffer(other, 'aqueduct')).toBe(false);
});

test('the sign writer names each work once', () => {
  const { t, homes } = town(20);
  for (const h of homes) h.floors = 6;
  const said = () =>
    [...t.state.freePlay!.queue, ...t.state.freePlay!.wall].filter(({ key }) => key === 'marketHall').length;
  for (let i = 0; i < 5; i++) stepFreePlay(t, 1);
  expect(said()).toBe(1);
});

test('the card of the springs tells what the place would give, and the line is the one that is built', () => {
  const { t } = town(4);
  t.pave([tileAt(t, 33, 41)]);
  const offers = springOffers(t, 31, 40);
  expect(offers.map(({ water }) => water).sort()).toEqual([44, 72]);
  for (const offer of offers) {
    expect(offer.name).not.toBe('');
    expect(offer.line).toEqual(aqueductLine(t, 31, 40, offer.spring));
    expect(offer.part).toBeGreaterThan(0.5);
  }
  expect(offers[0].coins).toBeLessThanOrEqual(offers[1].coins);
  const [first, second] = offers;
  const b = t.place('aqueduct', 31, 40, second.spring)!;
  expect(b.line).toEqual(second.line!);
  const stages = stagesOf(t, b);
  expect(stages.reduce((sum, { coins }) => sum + coins, 0)).toBe(second.coins);
  expect(stages.reduce((sum, { goods }) => sum + goods.wood!, 0)).toBe(second.goods.wood!);
  expect(waterAt(t, b, stages.length)).toBe(second.water);
  const after = springOffers(t, 13, 25);
  expect(after.find(({ spring }) => spring === second.spring)!.why).toBe('used');
  expect(after.find(({ spring }) => spring === first.spring)!.line).not.toBeNull();
});

test('the card says why no water comes: too high, or what stands in the way', () => {
  const { t } = town(4);
  const [near] = springsOf(VALLEY);
  const high = springOffers(t, 40, 6).find(({ spring }) => spring === near.tile)!;
  expect([high.why, high.line]).toEqual(['high', null]);
  // Homes on all four sides of the spring.
  const [x, y] = [near.tile % 64, Math.floor(near.tile / 64)];
  const ring = [
    [x - 1, y - 2],
    [x + 1, y - 1],
    [x, y + 1],
    [x - 2, y],
  ];
  for (const [i, [a, b]] of ring.entries())
    t.state.blds.push({ ...structuredClone(t.state.blds.at(-1)!), id: t.state.next + i, x: a, y: b });
  t.state.next += 4;
  t.rebuild();
  const shut = springOffers(t, 13, 25).find(({ spring }) => spring === near.tile)!;
  expect(shut.why).toBe('built');
  expect(shut.inWay.length).toBeGreaterThan(0);
  expect(shut.inWay.every((tile) => t.buildingAt[tile])).toBe(true);
});

test('what each answer saves on the panel is what it saves in the town', () => {
  for (const pipe of ['streets', 'baths', 'gardens'] as const) {
    const { t } = town(4);
    put(t, 'fountain', 30, 25);
    put(t, 'fountain', 31, 25);
    put(t, 'baths', 32, 25);
    const b = put(t, 'aqueduct', 10, 25);
    Object.assign(b.work!, { done: 3 });
    t.rebuild();
    const before = waterUsed(t);
    const promised = firstPipeSaves(t, b, pipe);
    Object.assign(b.work!, { done: 4, answer: pipe });
    t.rebuild();
    expect(before - waterUsed(t)).toBe(promised);
    if (pipe === 'streets') expect(promised).toBe(8 * (1 - FIRST_PIPE_TAKES.streets));
  }
});

test('the ghost of a hall names the shops that can go, and the finished hall agrees when it has goods', () => {
  const { t, homes } = town(10);
  const beats = [round(t, 14, 22), round(t, 24, 32)];
  for (const x of [16, 28]) {
    put(t, 'food', x, 25);
    put(t, 'goods', x + 1, 25);
  }
  const plan = hallPlan(t, 19, 25);
  expect(sorted(plan.rounds)).toEqual(beats.map(({ id }) => id));
  expect(sorted(plan.homes)).toEqual(homes.filter((h) => h.x <= 32).map(({ id }) => id));
  expect(plan.shops).toHaveLength(4);
  const hall = put(t, 'marketHall', 19, 25);
  Object.assign(hall.work!, { done: HALL.length - 1, answer: 'beds' });
  t.rebuild();
  hall.staffed = true;
  expect(sorted(hall.beats)).toEqual(sorted(plan.rounds));
  // Empty shelves serve nobody.
  expect(sparedShops(t, hall)).toEqual([]);
  Object.assign(hall.stock, { grain: 20 });
  expect(sparedShops(t, hall).map(({ kind }) => kind)).toEqual(['food', 'food']);
  Object.assign(hall.stock, { pottery: 20 });
  expect(sparedShops(t, hall)).toHaveLength(4);
  expect(whatHelps(t).marketHall.shops).toBe(4);
});

test('a dry fountain says so', () => {
  const { t } = town(4);
  const f = put(t, 'fountain', 30, 25);
  expect(trouble(t, f)).toBe('');
  t.bld(2)!.work!.done = 0;
  t.rebuild();
  expect(trouble(t, f)).toBe(TROUBLE.dry);
});

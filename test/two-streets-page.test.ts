import { expect, test } from 'bun:test';
import { COUNCIL } from '../src/data/council';
import { familyName } from '../src/data/families';
import { handbook } from '../src/data/handbook';
import { PEOPLE_PER_FLOOR } from '../src/data/homes';
import { FREE_MAPS } from '../src/data/maps';
import { STREETS } from '../src/data/text/twoStreets';
import { streetAt } from '../src/sim/twoStreets';
import { bookRules } from '../src/ui/handbook/rules';
import { streetCard } from '../src/ui/twoStreets';
import { randomPlayer } from '../tools/random-player';
import { streetTown } from './two-streets-town';

test('the card names both streets, their actual needs and the whole price', () => {
  const t = streetTown();
  const council = t.state.freePlay!.council!;
  const card = streetCard(t, council);
  expect(card.match(/<h1>/g)).toHaveLength(2);
  expect(card).toContain('same shaded square');
  for (const ask of council.asks) {
    const street = streetAt(t, ask.place)!;
    expect(card).toContain(familyName(street.family!));
    expect(card).toContain(`<b>${street.doors.length}</b><span>homes get a better view`);
    const people = street.doors.reduce((n, d) => n + t.bld(d.id)!.floors * PEOPLE_PER_FLOOR, 0);
    expect(card).toContain(`<b>${people}</b><span>people live there`);
    expect(card).toContain(`Give it to the ${familyName(street.family!)}`);
  }
  expect(card).toContain('0.4 loads of wood');
  expect(card.match(/80 coins/g)).toHaveLength(1);
  t.state.money = COUNCIL.keeps + 79;
  expect(streetCard(t, council)).toContain(`${COUNCIL.keeps} coins`);
  expect(streetCard(t, council)).not.toContain('do-council');
  t.state.money++;
  expect(streetCard(t, council)).toContain('do-council');
  const store = t.state.blds.find((b) => b.kind === 'store')!;
  store.stock.wood = 0;
  expect(streetCard(t, council)).not.toContain('do-council');
});

test('both streets have the same lines, and what speaks for the smaller one is always among them', () => {
  const t = streetTown();
  const [one, two] = t.state.freePlay!.council!.asks.map((ask) => streetAt(t, ask.place)!);
  const larger = { ...one, people: 140, pleasant: 0, fine: 4, ready: 0, oneMore: 1 };
  const smaller = { ...two, people: 80, pleasant: 0, fine: 2, ready: 0, oneMore: 2 };
  const kinds = (a: typeof one, b: typeof one) => {
    const [left, right] = STREETS.gains(a, b);
    expect(left.map((g) => g.of)).toEqual(right.map((g) => g.of));
    return left.map((g) => g.of);
  };
  expect(kinds(larger, smaller)).toEqual(['people', 'doors', 'oneMore']);
  expect(kinds(larger, { ...smaller, ready: 1 })).toEqual(['people', 'doors', 'ready', 'oneMore']);
  expect(kinds(larger, { ...smaller, oneMore: 0, pleasant: 2 })).toEqual([
    'people',
    'doors',
    'pleasant',
    'oneMore',
  ]);
  for (const need of ['variety', 'newCloth', 'moreWater', 'thirdFood', 'goods'] as const) {
    const [, list] = STREETS.gains(larger, { ...smaller, lastNeed: need });
    expect(list.at(-1)!.count).toBe(2);
    expect(list.at(-1)!.says).toStartWith('then need only');
    expect(list.at(-1)!.says.split(/\s+/).length).toBeLessThanOrEqual(8);
  }
  const [mixed] = STREETS.gains({ ...larger, oneMore: 3, lastNeed: undefined }, smaller);
  expect(mixed.at(-1)!.says).toBe('then need only one more thing');
});

test('the letter recalls the vote and the home even when another door stands empty', () => {
  const line = STREETS.visit(100, 1, 3, 6, 5, 2);
  expect(line).toContain('went to the others');
  expect(line).toContain('Comfortable now');
  expect(line).toContain('1 family has left');
  expect(line).toContain('2 homes have a better view');
  expect(line.split(/\s+/).length).toBeLessThanOrEqual(25);
});

test('the street speaks only if the family still lives there', () => {
  const words = (s: string) => s.split(/\s+/).length;
  for (const here of [true, false])
    for (const occupied of [0, 1, 6]) {
      const line = STREETS.visit(100, 1, here ? 0 : undefined, 6, occupied, 0);
      expect(words(line)).toBeLessThanOrEqual(25);
      expect(line.startsWith('“')).toBe(here && occupied > 0);
    }
});

test('the random player tries both streets under the town laws', () => {
  const firstGame = FREE_MAPS.length * 2 + 5 + FREE_MAPS.length + 1;
  const one = randomPlayer(1, 5, undefined, firstGame);
  const two = randomPlayer(2, 5, undefined, firstGame);
  expect(one['street-1']).toBe(1);
  expect(two['street-0']).toBe(1);
});

test('the council page follows the rules of the saved town', () => {
  const town = streetTown(false);
  const paragraphs = () =>
    handbook(bookRules(town))
      .find((p) => p.id === 'council')!
      .paragraphs!.join(' ');
  expect(paragraphs()).toContain('Two streets');
  delete town.state.freePlay!.twoStreets;
  expect(paragraphs()).not.toContain('Two streets');
});

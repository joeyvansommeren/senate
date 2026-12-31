import { expect, test } from 'bun:test';
import { DITCH_HINT } from '../src/data/freePlay';
import { LOAD } from '../src/data/goods';
import { FREE_MAPS, RIVER_MOUTH } from '../src/data/maps';
import { FIELD_WORDS } from '../src/data/text/fieldWater';
import { MONTH } from '../src/data/year';
import { digDitch } from '../src/sim/ditches';
import { ditchesFor } from '../src/sim/ditchSpots';
import { isWet } from '../src/sim/fieldLand';
import { fieldsOf, layFarm } from '../src/sim/fields';
import { stepFreePlay } from '../src/sim/freePlay';
import { tileAt } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import { during, playWith } from './switches';

playWith({ water: true, fields: true });

/** The river mouth with a farm beside the river and bread for a long time. */
function fieldTown() {
  const t = new Town(RIVER_MOUTH, 'freePlay');
  Object.assign(t.state, { money: 5000 });
  t.state.freePlay!.card = -1;
  // The street goes on past the fields, to a home.
  t.pave([41, 42, 43, 44, 45, 46, 47, 48].map((x) => tileAt(t, x, 23)));
  const farm = layFarm(t, 41, 24)!;
  farm.site = 0;
  Object.assign(t.place('plot', 47, 24)!, { site: 0, live: true, floors: 1 });
  t.state.blds.find((b) => b.kind === 'family')!.stock.grain = 40 * LOAD;
  t.rebuild();
  return { t, farm };
}

test('the proposed ditch can be dug as it is, helps the field, and is proposed once', () => {
  const { t, farm } = fieldTown();
  const [{ field, tiles }] = ditchesFor(t);
  expect(field.id).toBe(farm.id);
  expect(digDitch(t, tiles)).toBe(true);
  expect(fieldsOf(t, farm.id).some((tile) => isWet(t, tile))).toBe(true);
  expect(ditchesFor(t)).toEqual([]);
  t.undo();
  during({ water: false }, () => expect(ditchesFor(t)).toEqual([]));
});

test('land without a farm near the water has no proposal', () => {
  for (const map of FREE_MAPS) expect(ditchesFor(new Town(map, 'freePlay'))).toEqual([]);
});

test('he speaks of ditches once: after a year, with bread, and when nobody else wants something', () => {
  const { t, farm } = fieldTown();
  const book = t.state.freePlay!;
  const said = () => [...book.queue, ...book.wall].filter(({ key }) => key === 'ditch');
  /** The first look in this month, with nothing else on the wall. */
  const look = (month: number, isBusy = false) => {
    t.state.tick = month * MONTH + 1;
    book.queue = book.queue.filter(({ key }) => key === 'ditch');
    book.wall = book.wall.filter(({ key }) => key === 'ditch');
    book.trade.year = -27 + Math.floor((month + 2) / 12);
    if (isBusy) book.wall.push({ key: 'carts', kind: 'hint', text: 'Carts.', tick: t.state.tick });
    stepFreePlay(t, 1);
    return said().length;
  };
  expect(look(DITCH_HINT.months - 1)).toBe(0);
  const house = t.state.blds.find((b) => b.kind === 'family')!;
  const { grain } = house.stock;
  house.stock.grain = 0;
  expect(look(DITCH_HINT.months)).toBe(0);
  house.stock.grain = grain;
  // Somebody else speaks in each of these months.
  for (let i = 0; i < 24; i++) expect(look(DITCH_HINT.months + i, true)).toBe(0);
  // Other lines of a new town still go first, and he waits for a quiet month.
  let months = 0;
  while (!said().length && months < 24) look(DITCH_HINT.months + ++months);
  expect(said()).toHaveLength(1);
  expect(said()[0].place).toBe(tileAt(t, farm.x, farm.y));
  for (let i = 1; i < 6; i++) look(DITCH_HINT.months + months + i);
  expect(said()).toHaveLength(1);
});

test('a refusal has at most six words', () => {
  const { planks: _p, dig: _d, drain: _dr, marsh: _m, ...refusals } = FIELD_WORDS;
  for (const words of Object.values(refusals)) expect(words.split(' ').length, words).toBeLessThanOrEqual(6);
});

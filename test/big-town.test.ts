// Large maps and full towns: what the rules must still get right there.
import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { path, stepCost, tileAt } from '../src/sim/ground';
import { countPeople } from '../src/sim/homes';
import { trouble } from '../src/sim/staff';
import { Town } from '../src/sim/town';
import { bigTown } from './big-town';
import { during, OLD_MONEY, OLD_SMOKE, OLD_WATER } from './switches';

test('ways are right on a map with more tiles than a small number can hold', () => {
  const t = bigTown(256, 2000)!;
  const { gate, size } = t.map;
  const far = t.state.blds.filter((b) => b.kind === 'plot').at(-1)!;
  expect(far.y * size + far.x).toBeGreaterThan(32767);
  const door = t.state.beats.at(-1)!.tiles[0]!;
  const way = path(t, gate, door)!;
  expect(way.at(-1)).toBe(door);
  let before = gate;
  for (const tile of way) {
    expect([1, size]).toContain(Math.abs(tile - before));
    expect(stepCost(t, before, tile)).toBeGreaterThan(0);
    before = tile;
  }
});

test('a town of 10,000 people lives with the real rules', () => {
  const t = bigTown(128, 10000)!;
  expect(countPeople(t)).toBe(10000);
  expect(t.state.blds.filter((b) => trouble(t, b)).length).toBeLessThan(5);
  for (let i = 0; i < 840; i++) t.step();
  expect(countPeople(t)).toBeGreaterThan(9500);
});

/** The whole state, free play included. The annals and the words of a message only tell what happened, and no rule reads
 * them, so a new line in the texts is no other play. */
const withoutWords = (key: string, value: unknown) => (key === 'text' ? undefined : value);
const hash = ({ state }: Town) => {
  const { annals: _annals, ...freePlay } = state.freePlay ?? {};
  return new Bun.CryptoHasher('sha1')
    .update(JSON.stringify({ ...state, freePlay }, withoutWords))
    .digest('hex')
    .slice(0, 12);
};
/** A year in a large town, with everything that changes its layout. */
function yearOf(t: Town) {
  const months: string[] = [];
  const kinds = (kind: string) => t.state.blds.filter((b) => b.kind === kind);
  const loop = t.state.beats[0]!.tiles;
  const changes = [
    () => t.remove(loop[3]!), // cuts a street and a round
    () => t.undo(),
    () => t.remove(tileAt(t, kinds('store')[0]!.x, kinds('store')[0]!.y)),
    () => t.remove(tileAt(t, kinds('fountain')[2]!.x, kinds('fountain')[2]!.y)),
    () => t.undo(),
    () => t.pave([0, 1, 2, 3].map((k) => loop[8]! + t.map.size * (k + 2))),
    () => t.pause(kinds('granary')[1]!.id, true),
    () => t.setAuto(true),
  ];
  for (let month = 0; month < 13; month++) {
    changes[month]?.();
    for (let i = 0; i < MONTH; i++) t.step();
    months.push(hash(t));
  }
  return months;
}
// If you change a rule or a number on purpose, run: GOLDEN=write bun test test/big-town.test.ts
// A town of the older quarry must stay the same for ever, so its list changes only for another reason than the pit.
for (const pit of [false, true])
  test(`a large town in free play is the same for a year, ${pit ? 'with pits' : 'with the older quarry'}`, async () => {
    const file = Bun.file(new URL(pit ? './golden-pit.json' : './golden-big.json', import.meta.url));
    // These towns predate bricks, favours, winter bargains, the work year, patrons, the two streets, ships, guests and counted fish, and
    // smoke that reaches equally far on all sides. Play them with patronage enabled.
    const months = during(
      {
        pit,
        brick: false,
        favours: false,
        contracts: false,
        trust: false,
        twoStreets: false,
        ...OLD_MONEY,
        ...OLD_WATER,
        ...OLD_SMOKE,
      },
      () => {
        const old = during({ patron: false }, () => bigTown(128, 3000)!);
        return yearOf(old);
      },
    );
    if (process.env.GOLDEN === 'write') await Bun.write(file, `${JSON.stringify(months, null, 2)}\n`);
    expect(new Set(months).size).toBe(13);
    expect(months).toEqual(await file.json());
  }, 20000);

test('a large town goes on in the same way after it was saved and opened', () => {
  const t = bigTown(128, 3000)!;
  for (let i = 0; i < 500; i++) t.step();
  const loaded = new Town(t.map, JSON.parse(JSON.stringify(t.state)));
  for (let i = 0; i < 1200; i++) {
    t.step();
    loaded.step();
  }
  expect(hash(loaded)).toBe(hash(t));
});

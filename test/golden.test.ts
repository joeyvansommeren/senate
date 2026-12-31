// The rules must not change by accident. Each town below runs again, and its state must be the same, bit for bit,
// as the stored list. If you change a rule or a number on purpose, run: GOLDEN=write bun test test/golden.test.ts
import { expect, test } from 'bun:test';
import { TEST_MAPS } from '../src/data/maps/test';
import { MONTH } from '../src/data/year';
import { tileAt } from '../src/sim/ground';
import { proposeRound } from '../src/sim/rounds';
import { Town } from '../src/sim/town';
import { elbow, play, starWishes, twoStars, valleyLoop } from './towns';
import { fingerprint } from './version-1';

const FILE = new URL('./golden.json', import.meta.url).pathname;
const stored: Record<string, string[]> = (await Bun.file(FILE).exists()) ? await Bun.file(FILE).json() : {};

async function compare(name: string, now: string[]) {
  if (process.env.GOLDEN === 'write') {
    stored[name] = now;
    await Bun.write(FILE, `${JSON.stringify(stored, null, 2)}\n`);
  }
  expect(now).toEqual(stored[name]);
}

test('the loop town is the same for 24 months', async () => {
  const { town, wishes, area } = valleyLoop(),
    months: string[] = [];
  play(town, wishes, area, 24, () => months.push(fingerprint(town.state)));
  expect(new Set(months).size).toBe(24);
  await compare('loop', months);
});

test('the star town is the same for 24 months', async () => {
  const town = twoStars(20, 22, 12, 0)!,
    months: string[] = [];
  play(town, starWishes(town, 20, 22, 12, 0), [0, 0, 42, 42], 24, () => months.push(fingerprint(town.state)));
  await compare('star', months);
});

test('a town with every command is the same for 24 months', async () => {
  const { town: t, wishes } = valleyLoop(),
    months: string[] = [];
  const month = () => {
    for (let i = 0; i < MONTH; i++) t.step();
    months.push(fingerprint(t.state));
  };
  for (const [kind, x, y] of wishes.slice(0, 7)) t.place(kind, x, y);
  for (let y = 12; y < 28; y += 2) for (let x = 8; x < 26; x += 2) t.place('plot', x, y);
  for (let i = 0; i < 6; i++) month();
  t.pave(elbow(t, 6, 20, 6, 12));
  t.place('kiln', 4, 14);
  t.place('food', 7, 13);
  month();
  month();
  t.remove(tileAt(t, 12, 14));
  month();
  t.undo();
  month(); // a cut street, and back
  const shop = t.state.blds.find((b) => b.kind === 'food')!;
  t.remove(tileAt(t, shop.x, shop.y));
  month();
  month();
  month();
  t.undo();
  month();
  const round = t.addBeat(proposeRound(t, tileAt(t, 6, 16)))!;
  month();
  t.changeBeat(round.id, proposeRound(t, tileAt(t, 6, 20)));
  month();
  t.dropBeat(round.id);
  t.setAuto(true);
  month();
  t.pave(elbow(t, 24, 18, 32, 18));
  t.place('plot', 28, 16);
  t.place('well', 27, 17);
  month();
  month();
  const loaded = new Town(TEST_MAPS[0], JSON.parse(JSON.stringify(t.state))),
    rest = 24 - months.length;
  while (months.length < 24) month();
  for (let i = 0; i < rest * MONTH; i++) loaded.step();
  expect(JSON.stringify(loaded.state)).toBe(JSON.stringify(t.state));
  await compare('commands', months);
});

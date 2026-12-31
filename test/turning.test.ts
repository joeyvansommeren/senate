import { expect, test } from 'bun:test';
import sprites from '../art/out/sprites.json';
import { VALLEY } from '../src/data/maps';
import { tileAt } from '../src/sim/ground';
import { Town } from '../src/sim/town';
import { GAITS } from '../src/view/beasts';
import { openAround, roam, tourOver } from '../src/view/roam';

/** Milliseconds between two looks at the animal: less than one picture of the screen. */
const STEP = 10;

test('an animal looks where it goes before it goes there', () => {
  const t = new Town(VALLEY, 'freePlay');
  const isOpen = (tile: number) => t.map.terrain[tile] === 0 && !t.buildingAt[tile];
  let starts = 0;
  for (const kind of ['hare', 'deer', 'goat', 'dog'] as const) {
    const tour = tourOver(t, openAround(t, tileAt(t, 40, 40), 3, isOpen), isOpen, GAITS[kind]);
    for (let seed = 1; seed < 6; seed++) {
      let before = roam(t, tour, GAITS[kind], seed, 0, 0);
      let looked = 0;
      for (let clock = STEP; clock < 120_000; clock += STEP) {
        const now = roam(t, tour, GAITS[kind], seed, 0, clock);
        // It never looks aside while it walks.
        if (now.way) expect(now.next).toBeUndefined();
        if (now.way && !before.way) {
          starts++;
          const { dx, dy } = before.next!;
          expect([Math.sign(dx), Math.sign(dy)]).toEqual([Math.sign(now.dx), Math.sign(now.dy)]);
          expect(looked).toBeGreaterThan(100);
          expect(looked).toBeLessThan(200);
        }
        looked = now.next ? looked + STEP : 0;
        before = now;
      }
    }
  }
  expect(starts).toBeGreaterThan(100);
});

test('the pictures of a load that changes hands and of a turned head are all there', () => {
  const missing: string[] = [];
  const need = (name: string, frames: number) => {
    for (let frame = 0; frame < frames; frame++)
      for (let side = 0; side < 4; side++)
        if (!(`P${name}_${frame}_${side}` in sprites)) missing.push(`${name} ${frame} ${side}`);
  };
  for (const good of [
    'grain',
    'bread',
    'beans',
    'pork',
    'fish',
    'clay',
    'wood',
    'pottery',
    'wool',
    'cloth',
  ]) {
    need(`piece_${good}`, 3);
    need(`cartless_${good}`, 8);
  }
  for (const who of ['giveA', 'giveB', 'giveC', 'giveD', 'takeA', 'takeB', 'takeC']) need(who, 3);
  for (const beast of ['hare', 'deer', 'stag', 'goat', 'dog']) need(`${beast}_turn`, 2);
  expect(missing).toEqual([]);
});

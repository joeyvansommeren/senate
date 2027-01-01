import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { stockOf } from '../src/sim/goods';
import { whyNot } from '../src/sim/ground';
import { siteStage } from '../src/sim/sites';
import { filledJobs, jobsOf, trouble } from '../src/sim/staff';
import { atMost, watch } from './clock';
import { finishSites, put, run, runFed, runMonths, settlers, valley, village } from './small-valley';
import { elbow } from './towns';

test('a paused building needs no hands and makes nothing', () => {
  const t = valley();
  const homes = settlers(t, 6);
  const pit = put(t, 'claypit', 5, 21);
  finishSites(t);
  run(t, 40);
  const filled = filledJobs(t);
  t.pause(pit.id, true);
  expect(jobsOf(t, pit)).toBe(0);
  expect(filledJobs(t)).toBeLessThan(filled);
  expect(trouble(t, pit)).not.toBe('');
  const clay = stockOf(t, 'clay');
  runFed(t, homes, 1);
  expect(stockOf(t, 'clay')).toBe(clay);
  t.pause(pit.id, false);
  runFed(t, homes, 1);
  expect(stockOf(t, 'clay')).toBeGreaterThan(clay);
});

test('food goes first when hands are few', () => {
  const t = valley();
  const kiln = put(t, 'kiln', 12, 21);
  const pit = put(t, 'claypit', 5, 21);
  const shop = put(t, 'food', 11, 19);
  settlers(t, 4);
  finishSites(t);
  run(t, 40);
  expect([shop.staffed, pit.staffed, kiln.staffed]).toEqual([true, true, false]);
});

test('a site shows its stages in order', () => {
  const t = valley();
  const store = put(t, 'store', 8, 21);
  const stages = new Set<number>();
  while (store.site) {
    stages.add(siteStage(store));
    run(t, 1);
  }
  stages.add(siteStage(store));
  expect([...stages]).toEqual([0, 1, 2, 3]);
});

test('a pit needs clay, a forester needs trees, a farm needs farmland', () => {
  const t = valley();
  expect(whyNot(t, 'claypit', 5, 21)).toBe('');
  expect(whyNot(t, 'claypit', 12, 21)).toContain('clay');
  expect(whyNot(t, 'forester', 19, 21)).toBe('');
  expect(whyNot(t, 'forester', 38, 21)).toContain('trees');
  expect(whyNot(t, 'farm', 25, 33)).toBe('');
  expect(whyNot(t, 'farm', 25, 21)).not.toBe('');
});

test('speed: a year of a town with 60 homes', () => {
  const t = village();
  t.pave(elbow(t, 8, 8, 40, 8));
  t.pave(elbow(t, 22, 14, 40, 14));
  t.pave(elbow(t, 22, 8, 22, 14));
  let homes = t.state.blds.filter((b) => b.kind === 'plot').length;
  for (let y = 0; y < 28; y++)
    for (let x = 0; x < 44 && homes < 60; x++)
      if (!whyNot(t, 'plot', x, y)) {
        put(t, 'plot', x, y);
        homes++;
      }
  runMonths(t, 12);
  const start = watch();
  run(t, 12 * MONTH);
  const ms = start();
  console.log(`speed: ${homes} homes, one year ${Math.round(ms)} ms`);
  // The aim is 150 ms. A busy computer gets some room.
  expect(ms).toBeLessThan(atMost(400));
});

import { expect, test } from 'bun:test';
import { OFFERS } from '../src/data/freePlay';
import { LEVELS } from '../src/data/levels';
import { FREE_MAPS } from '../src/data/maps';
import { fireRun } from './players/fire';
import { sternOpening } from './players/guideReadings';

/** These towns look for faults, and a busy Mac is none. */
const LONG = 60000;

const RUNS = [
  ...(['watch', 'unwatched', 0, 1, 2] as const).map((plan) => ({ plan, level: 'roman' as const })),
  ...([0, 1, 2] as const).map((plan) => ({ plan, level: 'stern' as const })),
];
for (const map of FREE_MAPS) {
  for (const { plan, level } of RUNS) {
    const name = typeof plan === 'number' ? `guide, ${OFFERS[map.key][plan].tool}` : `Steward, ${plan}`;
    test(
      `${map.key} on ${level}: ${name}, through ten summers`,
      () => {
        const run =
          level === 'stern' && typeof plan === 'number'
            ? sternOpening(map, plan).fire
            : fireRun(map, plan, level);
        console.log([map.key, level, name, ...Object.entries(run).map((one) => one.join(' '))].join(' | '));
        expect(run.months).toBe(120);
        expect(run.ruined).toBeFalse();
        // This one start of the potter of Faesulae owes 304 coins after ten years. Five of them are in levels-guide.test.ts.
        const owes = map.key === 'faesulae' && level === 'stern' && plan === 2;
        expect(run.coins).toBeGreaterThan(owes ? -500 : 0);
        expect(run.people).toBeGreaterThan(0);
        // The wall speaks about the watch with the third Decent home, or in month 20, before any danger.
        expect(run.before).toBeGreaterThanOrEqual(8);
        // Where the homes stand apart at first, as beside the lake, he speaks later. The danger comes later too, and there is
        // always a year between them.
        const first = run.warnings[0] ?? Number.POSITIVE_INFINITY;
        expect(run.before).toBeLessThanOrEqual(Math.max(21, first - 12));
        if (run.warnings.length && plan !== 'watch') {
          expect(first).toBeGreaterThanOrEqual(26);
          // Comum with sheep stands farthest apart: its first roof is warm in month 60, and the watch saves it.
          expect(first).toBeLessThanOrEqual(typeof plan === 'number' ? 60 : 42);
        }
        const { fireWarning } = LEVELS[level];
        for (const [i, month] of run.fires.entries())
          expect(month - run.warnings[i]).toBeGreaterThanOrEqual(fireWarning);
        // Who follows the corner hears of the watch after the first warm roof. In 189 guided towns, ten years each, 162 of the first
        // warnings became a fire: the coins for the post came too late. Of 299 later warnings 296 did, because no watchman passed there.
        if (typeof plan !== 'number') expect(run.visited).toBe(plan === 'watch');
        // One post is enough from this start, but not from every one: at the river mouth a roof burns after year eight in five of nine
        // starts. It is a sheepfold beside the baths, where his watchman does not walk.
        if (plan === 'watch') expect([run.fires, run.roofs]).toEqual([[], 0]);
        else {
          // Without a watch the roofs burn. With one there was a danger at least once, and then the watch may have come in time.
          // Not every guided town has a fire: the potter of Comum has none in one of four, with the pit and without it, counted from 600
          // starts (docs/plan/16-the-pit.md). A warning came in all of them.
          expect(run.visited ? run.warnings.length : run.fires.length).toBeGreaterThanOrEqual(
            run.visited ? 1 : 2,
          );
          expect(run.roofs).toBeLessThanOrEqual(4);
          const burnt = run.fires.length + run.jumped.length;
          if (run.visited) expect(run.roofs).toBeLessThanOrEqual(burnt);
          else expect(run.roofs).toBe(burnt);
        }
      },
      LONG,
    );
  }
}

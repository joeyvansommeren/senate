// The whole of episode 1, played from the first card to the end by players of flesh and script.
import { expect, test } from 'bun:test';
import { MONTH } from '../src/data/year';
import { tileAt } from '../src/sim/ground';
import { openAllTools, ruin } from '../src/sim/story';
import { goodMoments, longestWait, playEpisode, table } from './players/diary';
import { LOOP, type Plan, STAR } from './players/plans';
import { type Habits, newPlayer, SENSIBLE } from './players/player';
import { kinds } from './players/spots';

const PLANS = [LOOP, STAR];
const TEN_MINUTES = 600;
const TIGHT = 250;

for (const plan of PLANS)
  test(`the ${plan.name} player ends episode 1 in month 14 to 20, and has to count his coins`, () => {
    const player = newPlayer(plan);
    const diary = playEpisode(player, 48);
    console.log(`Episode 1, ${plan.name}\n${table(diary, 3)}`);
    expect(diary.ended).toBeGreaterThanOrEqual(14);
    expect(diary.ended).toBeLessThanOrEqual(20);
    expect(diary.lowest).toBeLessThan(TIGHT);
    expect(diary.lowest).toBeGreaterThan(-TIGHT);
  });

for (const plan of PLANS)
  test(`something good happens all the time in the first ten minutes of the ${plan.name} player`, () => {
    const diary = playEpisode(newPlayer(plan), 48);
    const firstPlain = diary.moments.find((m) => m.what === 'up')!;
    expect(firstPlain.at).toBeLessThan(180);
    expect(goodMoments(diary)[0].at).toBeLessThan(90);
    expect(longestWait(diary, 0, TEN_MINUTES)).toBeLessThanOrEqual(90);
  });

// ---------- players who do it another way ----------
const ODD: Record<string, { habits: Partial<Habits>; allTools?: boolean }> = {
  'who builds no second kiln': { habits: { secondKiln: false } },
  'who pays the debt on the first day': { habits: { debt: 'firstDay' } },
  'who builds far too many homes': { habits: { people: [700, 1200], reserve: 0 } },
  'who forgets the food': { habits: { mindsFood: false } },
  'who does the steps in another order': {
    habits: { before: ['store', 'kiln', 'claypit', 'forester', 'food'] },
    allTools: true,
  },
};
for (const [name, { habits, allTools }] of Object.entries(ODD))
  test(`a player ${name} is never stuck`, () => {
    for (const plan of PLANS) {
      const player = newPlayer(plan, habits);
      if (allTools) openAllTools(player.t);
      const diary = playEpisode(player, 48);
      expect(diary.ruined, plan.name).toBe(false);
      expect(diary.ended, plan.name).toBeGreaterThan(0);
      expect(diary.ended, plan.name).toBeLessThanOrEqual(28);
    }
  });

/** Plays ten months, breaks something, looks at the town for a year, and then goes on as if nothing happened. */
function breakAndRepair(plan: Plan, tilesToRemove: (t: ReturnType<typeof newPlayer>['t']) => number[]) {
  const player = newPlayer(plan);
  playEpisode(player, 10);
  const { t } = player;
  for (const tile of tilesToRemove(t)) expect(t.remove(tile)).toBe(true);
  for (let i = 0; i < 12 * MONTH; i++) t.step();
  expect(ruin(t)).toBeNull();
  player.change(SENSIBLE);
  return playEpisode(player, 72);
}
test('a player who removes his store finds the way back a year later', () => {
  for (const plan of PLANS) {
    const diary = breakAndRepair(plan, (t) => kinds(t, 'store').map((b) => tileAt(t, b.x, b.y)));
    expect(diary.ended, plan.name).toBeGreaterThan(0);
  }
});
test('a player who cuts the street to the gate finds the way back a year later', () => {
  for (const plan of PLANS) {
    const diary = breakAndRepair(plan, (t) => [tileAt(t, 4, 24)]);
    expect(diary.ended, plan.name).toBeGreaterThan(0);
  }
});

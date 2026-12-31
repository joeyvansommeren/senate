import { expect, test } from 'bun:test';
import { playPit } from '../tools/pit-law';
import { themes } from '../tools/pit-openings';

// Every theme and map, including a crop that can lose its farmer on reload. These are assertions
// about the game. A failure stays red until the builder repairs the rule.
test('short quarry towns keep all the laws', () => {
  const reports: string[] = [];
  const counts: Record<string, number> = {};
  // 17 loses a harvest on reload. 18 builds over a block. 48 undoes a work order.
  for (const seed of [...themes.map((_, i) => i + 1), 17, 18, 48]) {
    const result = playPit(seed, true);
    reports.push(...result.reports);
    for (const [key, n] of Object.entries(result.counts)) counts[key] = (counts[key] ?? 0) + n;
  }
  for (const what of [
    'arretium-open',
    'river-mouth',
    'comum',
    'farmhouse',
    'sow',
    'ferry',
    'pump',
    'ditch',
    'planks',
    'aqueduct',
    'well',
    'wall',
    'order',
    'raze yard',
    'raze gate road',
    'raze farm path',
    'raze ox way',
    'raze cart way',
    'raze planks',
    'raze ferry',
    'undo',
  ])
    expect(counts[what] ?? 0, what).toBeGreaterThan(0);
  if (reports.length) throw Error(reports.join('\n'));
}, 120000);

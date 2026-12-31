import { expect, test } from 'bun:test';
import { COMUM } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { Town } from '../src/sim/town';
import { withdrawnPrice } from '../src/ui/withdrawnPrice';
import { varied } from './players/starts';

test('July at the lake keeps the current quote once and the reason until August', () => {
  const t = varied(new Town(COMUM, 'freePlay'), 8);
  const wall = t.state.freePlay!.wall;
  const original = {
    kind: 'news',
    tick: 23540,
    key: 'news-army--25',
    text: 'Grain may cost 35 coins.',
  } as const;
  const end = {
    ...original,
    key: `${original.key}-ends`,
    tick: 23960,
    text: 'Grain costs 30 coins a load here. The soldiers buy theirs in another town.',
  };
  wall.push(original);
  expect(withdrawnPrice(t)).toBeUndefined();
  wall.push(end);
  t.state.tick = end.tick;
  const before = JSON.stringify(t.state);
  const pair = withdrawnPrice(t)!;
  expect(pair.words).toContain('another town');
  expect(pair.words).not.toContain('35 coins');
  expect(pair.words.match(/30 coins/g)).toHaveLength(1);
  expect(pair.words.split(/\s+/).length).toBeLessThanOrEqual(25);
  expect(pair.reason).toContain('another town');
  expect(JSON.stringify(t.state)).toBe(before);
  t.state.tick += MONTH;
  expect(withdrawnPrice(t)?.reason).toBeUndefined();
  end.tick += MONTH * 4;
  expect(withdrawnPrice(t)).toBeUndefined();
});

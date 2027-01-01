import { expect, test } from 'bun:test';
import { frameBlock } from '../src/sim/blockFrame';
import { proposeBlock } from '../src/sim/blocks';
import { proposeBeds, proposeFountains } from '../src/sim/districtPlans';
import { districtsOf, nameDistrict, suggestDistrict } from '../src/sim/districts';
import { countPeople } from '../src/sim/homes';
import { bigTown } from './big-town';
import { costOf, quickEnough, watch } from './clock';

test('a block and a district in a 192 by 192 town of 10,000 people take less than 20 ms to propose', () => {
  const t = bigTown(192, 10000)!;
  // The rules of a town that knows salt or iron inherit from others, and a spread would lose all of those.
  Object.defineProperty(t, 'rules', { value: Object.create(t.rules, { blocks: { value: true } }) });
  expect(countPeople(t)).toBe(10000);
  const corners = t.state.beats[0].tiles;
  const block = frameBlock(t, Math.min(...corners), Math.max(...corners))!;
  const drawing = suggestDistrict(t);
  expect(nameDistrict(t, 'Porta Capena', drawing)).toBe('');
  const district = districtsOf(t)[0];
  const before = JSON.stringify(t.state);
  let most = 0;
  const costs = costOf(() => {
    const blocks: number[] = [];
    const districts: number[] = [];
    for (let i = 0; i < 30; i++) {
      const proposes = watch();
      const proposal = proposeBlock(t, block, 192 * 30 + 50 + i, i % 4)!;
      blocks.push(proposes());
      const names = watch();
      suggestDistrict(t);
      proposeFountains(t, district);
      proposeBeds(t, district);
      districts.push(names());
      most = Math.max(most, proposal.homes);
    }
    return { blocks, districts };
  }, 5);
  expect(most).toBeGreaterThan(0);
  expect(JSON.stringify(t.state)).toBe(before);
  for (const [name, limit] of [
    ['blocks', 1.9],
    ['districts', 1.9],
  ] as const) {
    const list = costs[name];
    list.sort((a, b) => a - b);
    console.log(
      `${name} (ms), median ${list[15].toFixed(2)}, p95 ${list[28].toFixed(2)}, max ${list[29].toFixed(2)}`,
    );
    quickEnough(list[15], limit, name);
  }
});

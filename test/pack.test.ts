// art/pack.py is Python. Where that is not there, as on a machine that only builds the game, its rules are not asked.
import { expect, test } from 'bun:test';

const hasPython = Bun.spawnSync(['python3', '-c', 'import numpy, PIL'], { stderr: 'ignore' }).exitCode === 0;

(hasPython ? test : test.skip)(
  'a pack keeps pixels and anchors, trims its sheets, and puts what two late themes share in "town"',
  () => {
    const run = Bun.spawnSync(['python3', 'art/check_pack_rules.py']);
    expect(run.stderr.toString()).toBe('');
    expect(run.stdout.toString()).toContain('keeps its rules');
  },
  60_000,
);

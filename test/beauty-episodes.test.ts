// Recorded on 69f9669, before beauty. Include the whole state at each month and at the end of the episode.
import { expect, test } from 'bun:test';
import { playEpisode } from './players/diary';
import { LOOP, STAR } from './players/plans';
import { newPlayer } from './players/player';
import { withOriginalNews } from './version-1';

const before = [
  [
    LOOP,
    '37d5279504bf0aa2b52e5eeb8427f56298d3a2c6a5f0acdcba454cf11b9c7069',
    'd61cc85781fc4d91373bc21f4f76d3010654505ed2ecb85d6d6a3c8850a6475c',
  ],
  [
    STAR,
    '372805fca7bfb0895ec576f9617f09569830484cf8c261af1b599db818e33c8b',
    'b5fc539cf9a6de46b747057f1a44c89ebec3a249cc75342d274d5b704b10fbc9',
  ],
] as const;

for (const [plan, first, second] of before)
  test(`beauty leaves both episodes of the ${plan.name} player unchanged`, () => {
    const player = newPlayer(plan);
    function play() {
      const hash = new Bun.CryptoHasher('sha256');
      const record = () => hash.update(JSON.stringify(withOriginalNews(player.t.state)));
      expect(playEpisode(player, 60, record).ended).toBeGreaterThan(0);
      record();
      return hash.digest('hex');
    }
    expect(play()).toBe(first);
    player.t.startEpisode(2);
    expect(play()).toBe(second);
  });

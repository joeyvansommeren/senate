// A sensible player plays both episodes, and prints a table with one line for each month.
// Use: bun tools/play.ts [loop|star] [--guide] [--pause=100] [--episode=1] [--text] [--moments]
// --guide: the player builds farms and workshops only when the guide says so. --pause: ticks between two actions.
import { ARRETIUM } from '../src/data/maps/arretium';
import { Town } from '../src/sim/town';
import { longestWait, notices, playEpisode, table } from '../test/players/diary';
import { LOOP, STAR } from '../test/players/plans';
import { Player } from '../test/players/player';

const args = process.argv.slice(2);
const has = (name: string) => args.includes(`--${name}`);
const pause = Number(args.find((arg) => arg.startsWith('--pause='))?.slice(8) ?? 100);
const player = new Player(new Town(ARRETIUM), args.includes('star') ? STAR : LOOP, {
  pause,
  ...(has('guide') && { byGuide: true, people: [160, 360] }),
});

for (const episode of [1, 2] as const) {
  if (episode === 2) {
    if (has('episode=1') || !player.t.state.story!.ended) break;
    player.t.startEpisode(2);
  }
  const started = performance.now();
  const diary = playEpisode(player, episode === 1 ? 48 : 60);
  console.log(`\nEpisode ${episode}, ${player.plan.name}. ${Math.round(performance.now() - started)} ms`);
  console.log(table(diary));
  console.log(
    `ended in month ${diary.ended || 'never'}, lowest ${Math.round(diary.lowest)} coins,`,
    `first Plain home after ${diary.moments.find((m) => m.what === 'up')?.at} s,`,
    `longest wait in the first 10 minutes ${longestWait(diary, 0, 600)} s`,
  );
  if (has('text')) {
    console.log(notices(player).join('\n'));
    const month = (at: number) => String(Math.floor(at / 42) + 1).padStart(3);
    console.log(
      diary.tasks
        .map(({ at, text }) => `  ${month(at)} ${String(Math.round(at)).padStart(5)} s  ${text}`)
        .join('\n'),
    );
  }
  if (has('moments'))
    console.log(
      diary.moments
        .filter((m) => m.at < 600)
        .map((m) => `${m.at} ${m.what} ${m.key ?? ''}`)
        .join('\n'),
    );
}

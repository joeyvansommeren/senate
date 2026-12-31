// Cost of the rules alone. Run with Bun, one start at a time. See docs/review/23-speed.md.
// Each speed gets the same whole month, including meals and tax day. Never skip a tick in the comparison.
import { MONTH, TICK_MS } from '../src/data/year';
import { countPeople } from '../src/sim/homes';
import { saveTown } from '../src/sim/save';
import { bigTown } from '../test/big-town';
import { varied } from '../test/players/starts';

const start = Number(process.argv[2] ?? 0);
const frame = 1000 / 60;
const ms = (n: number) => Number(n.toFixed(3));

for (const people of [1000, 2500, 10000]) {
  let expected = '';
  for (let speed = 1; speed <= 10; speed++) {
    const town = varied(bigTown(192, people)!, start);
    for (let i = 0; i < MONTH; i++) town.step();
    town.news.length = 0;
    if (countPeople(town) !== people) throw new Error('Wrong population at the start of April');

    const times: number[] = [];
    let total = 0;
    let over = 0;
    let at = 0;
    // At 60 frames a second one tick costs three frames at speed 1. Count in whole units to avoid drift.
    let rest = 0;
    while (at < MONTH) {
      rest += 1000 * speed;
      const began = performance.now();
      let elapsed = 0;
      let wouldSkip = false;
      while (rest >= 60 * TICK_MS && at < MONTH) {
        // main.ts would discard the remaining whole ticks of this frame.
        if (speed > 4 && elapsed > 6) wouldSkip = true;
        town.step();
        at++;
        rest -= 60 * TICK_MS;
        elapsed = performance.now() - began;
      }
      if (wouldSkip) over++;
      times.push(elapsed);
      total += elapsed;
      town.news.length = 0;
    }
    const text = saveTown(town);
    if (town.state.tick !== 2 * MONTH || (expected && expected !== text)) throw new Error('Town changed');
    expected = text;
    times.sort((a, b) => a - b);
    const p99 = times[Math.floor(times.length * 0.99)];
    const late = times.filter((n) => n > frame).length;
    console.log(
      start,
      people,
      speed,
      times.length,
      ms(total),
      ms(total / times.length),
      ms(p99),
      ms(times.at(-1)!),
      over,
      late,
    );
  }
}

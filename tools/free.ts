// Sensible players live in free play, and print a table with one line for each year.
// Use: bun tools/free.ts [wheat|fish|sheep|pottery|mixed] [valley|mouth|lake] [--years=10] [--pause=140] [--people=1000] [--did]
import { FREE_MAPS } from '../src/data/maps';
import { liveFree, yearTable } from '../test/players/freeYears';
import { Steward, TRADES } from '../test/players/steward';

const args = process.argv.slice(2);
const number = (name: string, usual: number) =>
  Number(args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1] ?? usual);
const names = (Object.keys(TRADES) as (keyof typeof TRADES)[]).filter(
  (name) => args.includes(name) || !Object.keys(TRADES).some((one) => args.includes(one)),
);
for (const [i, map] of FREE_MAPS.entries()) {
  const places = ['valley', 'mouth', 'lake'];
  if (places.some((name) => args.includes(name)) && !args.includes(places[i])) continue;
  for (const name of names) {
    const started = performance.now();
    const player = new Steward(map, TRADES[name], {
      pause: number('pause', 140),
      people: number('people', 1000),
    });
    const list = liveFree(player, number('years', 10));
    console.log(`\n${map.name}: ${TRADES[name].name}. ${Math.round(performance.now() - started)} ms`);
    const some = [2, 4, 6, 8, 10];
    console.log(yearTable(args.includes('--short') ? list.filter(({ year }) => some.includes(year)) : list));
    if (args.includes('--did')) for (const { year, did } of list) console.log(`${year}: ${did.join(', ')}`);
  }
}

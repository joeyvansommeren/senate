// Use: bun tools/wanted.ts [years], 10 when you say nothing.
import { LOAD } from '../src/data/goods';
import { type WantedYear, wantedTowns } from '../test/players/wanted';

function counted(actions: string[]) {
  const counts = new Map<string, number>();
  for (const action of actions) counts.set(action, (counts.get(action) ?? 0) + 1);
  return [...counts].map(([name, count]) => (count > 1 ? `${count}× ${name}` : name));
}

const list = (items: string[]) => items.join(', ') || '–';
const number = (n: number) => String(n).padStart(5);

function row(y: WantedYear) {
  const orders = y.orders.map((o) => `${o.partner} ${o.units / LOAD} ${o.good} (${o.state})`);
  const needs = [...y.asks, ...y.open.map((name) => `? ${name}`)];
  const prices = [...y.buys, ...(y.left ? [`still: ${y.left}`] : [])];
  return [
    `${number(y.year)} ${number(y.people)} ${number(y.chest)} ${number(y.income)}`,
    y.dead.join(', ') || 'wanted',
    `${orders.length} ${orders.join(', ')}`,
    list(needs),
    list(counted(y.did)),
    list(prices),
  ].join(' | ');
}

const count = Number(process.argv[2] ?? 10);
const towns = await wantedTowns(count);
const all = towns.flatMap((town) => town.years);
const questions = all.flatMap((y) => y.orders);
const wanted = all.filter((y) => !y.dead.length);
const delivered = questions.filter((order) => order.state === 'done');
console.log(
  `${wanted.length}/${all.length} wanted years. ${delivered.length}/${questions.length} partner orders delivered.`,
);
console.log('Roman, March to February. Income excludes building and works. Order sizes are in loads.');
console.log(
  'A question mark means no matching action showed progress. “Still” gives a purchase open in February.',
);
for (const { town, years } of towns) {
  const orders = years.flatMap((y) => y.orders);
  const done = orders.filter((o) => o.state === 'done').length;
  console.log(
    `\n${town} — ${years.filter((y) => !y.dead.length).length}/${count} wanted, ${orders.length} questions, ${done} delivered`,
  );
  console.log(
    ' year  pop. chest   net | result | questions | what asked | what the player did | useful purchases (coins)',
  );
  for (const year of years) console.log(row(year));
}

const dead = towns.flatMap(({ town, years }) =>
  years.filter((y) => y.dead.length).map((y) => ({ town, year: y.year, why: y.dead.join(', ') })),
);
console.log('\nThe dead years.');
console.table(dead);

console.log('\nYears with the most dead towns first. Reasons can overlap.');
console.log('Idle means no action. No answer means actions made no measured progress.');
console.log(
  'No buy means no useful purchase. An unused chest exceeds two years of income with no purchase left.',
);
const byYear = towns[0].years.map(({ year }) => {
  const years = all.filter((row) => row.year === year);
  const failing = (reason: string) => years.filter((y) => y.dead.includes(reason)).length;
  const dead = years.filter((y) => y.dead.length).length;
  const questions = years.flatMap((y) => y.orders).length;
  return {
    year,
    dead,
    idle: failing('idle'),
    'no answer': failing('no answer'),
    'no buy': failing('no buy'),
    'unused chest': failing('unused chest'),
    questions,
  };
});
console.table(byYear.sort((a, b) => b.dead - a.dead || b.idle - a.idle));

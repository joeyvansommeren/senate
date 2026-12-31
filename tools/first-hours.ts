// One line per guided town. Give the run numbers explicitly so each job can be small.
// With --comfort play twenty years and allow each Praefectura at least another 84 months.
// 0..8 repeat the first nine diaries. 9..26 take the other offers. Then starts 0 and 10.
import { OFFERS } from '../src/data/freePlay';
import { FREE_MAPS } from '../src/data/maps';
import { MONTH } from '../src/data/year';
import { countPeople } from '../src/sim/homes';
import { comfortableHomes, rankOf } from '../src/sim/rank';
import { guide } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { type FreeLog, followGuide } from '../test/players/free';
import { varied } from '../test/players/starts';

function play(run: number) {
  const opening = run % 9;
  const map = FREE_MAPS[Math.floor(opening / 3)];
  const offer = Math.floor(run / 9) % 3;
  const level = (['calm', 'roman', 'stern'] as const)[run % 3];
  const start = [opening + 1, 0, 10][Math.floor(run / 27)];
  const town = varied(new Town(map, 'freePlay', level), start);
  const book = town.state.freePlay!;
  const log: FreeLog = { tasks: [], built: [] };
  const failed: { month: number; task: string }[] = [];
  const diary: { people: number; rank: number; coins: number; step?: string; task?: string }[] = [];
  const long = process.argv.includes('--comfort');
  let end = long ? 240 : 120;
  let praefectura = 0,
    municipium = 0,
    patron = 0;
  let prefix: string | undefined;
  let debt = 0;
  let first = 0;
  let forum = 0;
  let still = 0;
  let repeats = 0;
  let lastChange = 0;
  let lastAdvice = 0;
  let lastStep = 0;
  let repeatsByStep = 0;
  for (let month = 1; month <= end && !book.ruined; month++) {
    for (let tick = 0; tick < MONTH && !book.ruined; tick++) {
      if (!(town.state.tick % 100)) {
        const previous = log.failed;
        followGuide(town, offer, log);
        if (log.failed && previous !== log.failed) failed.push({ month, task: log.failed });
        debt = Math.max(debt, -town.state.money);
      }
      town.step();
      town.news.length = 0;
      if (long) {
        if (!praefectura && rankOf(town) >= 3) {
          praefectura = month;
          // Before the next click. No new advice has been followed at the new rank.
          prefix = Bun.hash(JSON.stringify(town.state)).toString(16);
          end = Math.max(end, month + 84);
        }
        if (!patron && book.patron && 'family' in book.patron) patron = month;
      }
      debt = Math.max(debt, -town.state.money);
    }
    const advice = guide(town);
    const task = advice?.task;
    const step = advice?.id;
    const people = countPeople(town);
    const rank = rankOf(town);
    const comfortable = comfortableHomes(town).length;
    if (!first && comfortable) first = month;
    if (!municipium && rank >= 4) municipium = month;
    if (!forum && rank >= 2) forum = month;
    const previous = diary.at(-1);
    if (previous?.people !== people || previous.rank !== rank) lastChange = month;
    if (month === lastChange || previous?.task !== task) lastAdvice = month;
    if (month === lastChange || previous?.step !== step) lastStep = month;
    repeatsByStep = Math.max(repeatsByStep, month - lastStep + 1);
    still = Math.max(still, month - lastChange + 1);
    repeats = Math.max(repeats, month - lastAdvice + 1);
    diary.push({
      people,
      rank,
      coins: Math.round(town.state.money),
      step,
      task,
      ...(long && { comfortable, goodMonths: book.goodMonths }),
    });
  }
  return {
    run,
    map: map.key,
    offer: OFFERS[map.key][offer].tool,
    level,
    start,
    first,
    forum,
    ...(long && {
      praefectura,
      municipium,
      patron,
      prefix: prefix ?? Bun.hash(JSON.stringify(town.state)).toString(16),
      stone: book.seen.includes('bath-stone'),
      inThreeYears: !!(praefectura && first && first <= praefectura + 36),
      inSevenYears: !!(praefectura && municipium && municipium <= praefectura + 84),
      familyByFifteen: !!patron && patron <= 180,
      // Month ends can hide a useful task between two savings reminders.
      visits: process.argv.includes('--diary')
        ? log.tasks.map(({ month, ...task }) => ({ month: month + 1, ...task }))
        : undefined,
    }),
    debt,
    still,
    repeats,
    repeatsByStep,
    failed,
    ruined: !!book.ruined,
    five: diary[59],
    ten: diary[119],
    diary: process.argv.includes('--diary') ? diary : undefined,
  };
}

for (const arg of process.argv.slice(2)) {
  if (arg === '--diary' || arg === '--comfort') continue;
  const run = Number(arg);
  if (!Number.isInteger(run) || run < 0 || run > 80) throw new RangeError(arg);
  console.log(JSON.stringify(play(run)));
}

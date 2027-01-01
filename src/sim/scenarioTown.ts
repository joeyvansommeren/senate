// The town that is there on the first day of a scenario. The file names streets, homes and buildings line by line, and
// each line is built with the rules of the game. So a town that could not exist is refused, in plain words.

import { BUILDINGS } from '../data/buildings';
import { POET } from '../data/episodes/five';
import { RETURN } from '../data/episodes/four';
import { GOODS, LOAD } from '../data/goods';
import { MAX_FLOORS } from '../data/homes';
import { FREE_MAPS } from '../data/maps';
import { scenarioFields } from '../data/scenarios';
import type { ScenarioDef } from '../data/scenarios/form';
import { BUILDING_NAMES, GOOD_NAMES, QUALITY_NAMES } from '../data/text';
import { whyNot } from './ground';
import { homeCount } from './homeCount';
import { giveBack } from './places';
import { poetBook } from './poetBook';
import { riverYard } from './riverYard';
import { newBook } from './scenario';
import { Town } from './town';
import type { Bld, Kind, Stock } from './types';
import { stagesOf } from './works';

/** Enough to build everything. The coins of the file come afterwards. */
const TO_BUILD = 1_000_000;
/** What a family has at home on the first day. */
const MONTHS_AT_HOME = 3;

const STREET = /^street\s+(\d+)\s*,\s*(\d+)\s+to\s+(\d+)\s*,\s*(\d+)$/;
const HOME = /^home\s+(\d+)\s*,\s*(\d+)\s+([A-Za-z]+)\s+(\d+)$/;
const STAGE = /^(conduit|temple)\s+stage\s+(\d+)$/;
const BUILDING = /^([a-z]+)\s+(\d+)\s*,\s*(\d+)$/;

/** The name in the file is the name in the code: "claypit 5,18". */
const isKind = (name: string): name is Kind => Object.hasOwn(BUILDINGS, name);

/** Gives the town, and what is wrong with the lines. */
export function buildScenario(def: ScenarioDef, previous?: Town): { town: Town; problems: string[] } {
  const problems: string[] = [];
  const map = FREE_MAPS.find(({ key }) => key === def.map);
  if (!map) throw new Error(`Choose a free play map instead of "${def.map}".`);
  const t = new Town(map, 'freePlay');
  const { state } = t;
  if (!def.features?.includes('stone')) delete state.freePlay!.pit;
  state.money = TO_BUILD;
  // A scenario keeps the farms with which it was written.
  if (!scenarioFields(def.id)) delete state.freePlay!.fields;
  if (!def.features?.includes('beer')) delete state.freePlay!.barley;
  delete state.freePlay!.bricks;
  delete state.freePlay!.marble;
  delete state.freePlay!.news;
  delete state.freePlay!.visits;
  delete state.freePlay!.start;
  delete state.freePlay!.drought;
  delete state.freePlay!.snow;
  if (def.features?.includes('flood')) state.freePlay!.flood = {};
  else delete state.freePlay!.flood;
  delete state.freePlay!.storm;
  delete state.freePlay!.favours;
  delete state.freePlay!.patron;
  delete state.freePlay!.trust;
  delete state.freePlay!.twoStreets;
  delete state.freePlay!.contracts;
  delete state.freePlay!.market;
  delete state.freePlay!.taxes;
  delete state.freePlay!.shore;
  delete state.freePlay!.iron;
  delete state.freePlay!.evenSmoke;
  delete state.freePlay!.loans;
  delete state.freePlay!.silver;
  if (!def.features?.includes('gold')) delete state.freePlay!.gold;
  for (const b of state.blds) b.stock = {};

  def.town.forEach((line, i) => {
    const problem = buildLine(t, line.trim(), def);
    if (problem) problems.push(`town, line ${i + 1} "${line}": ${problem}`);
  });
  if (def.cartTo !== undefined && !state.roads[def.cartTo])
    problems.push('cart to: There must be a street at the far end on the first day.');
  for (const b of state.blds) {
    Object.assign(b, { site: 0, stock: { ...ON_SHELVES[b.kind] } });
    // The automatic first stage was built before we arrived.
    if (b.theatre) Object.assign(b.work!, { done: 1, running: false, ticksLeft: 0 });
    // Ruso is invited because the town has just finished the stone stage wall.
    if (def.id === POET && b.theatre) {
      b.work!.done = 3;
      Object.assign(b.theatre, { seats: 'stone', statue: 'actor' });
    }
  }
  t.rebuild();
  for (const good of GOODS) {
    const left = giveBack(t, good, (def.stock[good] ?? 0) * LOAD);
    if (left)
      problems.push(
        `stock, ${good}: No room for ${left / LOAD} loads of ${GOOD_NAMES[good].toLowerCase()}. Add a store or a granary.`,
      );
  }

  state.money = def.start.coins;
  delete state.coins;
  state.freePlay!.trade.year = def.start.year;
  state.freePlay!.card = 0;
  const book = newBook(def);
  const home = def.after && previous && homeCount(previous, def.after);
  if (home) book.home = home;
  const yard = def.id === RETURN && previous && riverYard(previous);
  if (yard) book.river = yard;
  if (def.id === POET) book.poet = poetBook(previous);
  state.freePlay!.scenario = book;
  // The town has permission to strike bronze from day one. There is no shortage.
  if (def.features?.includes('coin')) state.freePlay!.coin = { state: 'passed', since: 0 };
  t.setAuto(true);
  // From the state alone, so that nobody can undo the town that was there.
  return { town: new Town(map, state), problems };
}

/** Builds one line. Gives the reason if that is not possible. */
function buildLine(t: Town, line: string, def: ScenarioDef): string {
  const street = STREET.exec(line);
  if (street) {
    const [x0, y0, x1, y1] = street.slice(1).map(Number);
    if (x0 !== x1 && y0 !== y1) return 'A street goes straight. Write two lines for a corner.';
    const tiles: number[] = [];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= steps; i++)
      tiles.push((y0 + Math.sign(y1 - y0) * i) * t.map.size + x0 + Math.sign(x1 - x0) * i);
    t.pave(tiles);
    const gap = tiles.find((tile) => !t.state.roads[tile]);
    return gap === undefined
      ? ''
      : `No street can lie on ${gap % t.map.size},${Math.floor(gap / t.map.size)}.`;
  }
  const home = HOME.exec(line);
  if (home) {
    const [x, y, floors] = [home[1], home[2], home[4]].map(Number);
    const quality = QUALITY_NAMES.findIndex((name) => name.toLowerCase() === home[3].toLowerCase());
    if (quality < 0) return `"${home[3]}" is no quality. Use ${QUALITY_NAMES.join(', ')}.`;
    if (floors < 1 || floors > MAX_FLOORS[quality])
      return `A ${QUALITY_NAMES[quality]} home has 1 to ${MAX_FLOORS[quality]} floors.`;
    const why = whyNot(t, 'plot', x, y);
    if (why) return `${why}.`;
    moveIn(t.place('plot', x, y)!, quality, floors);
    return '';
  }
  const stage = STAGE.exec(line);
  if (stage) {
    const b = t.state.blds.find(({ kind }) => kind === stage[1]);
    if (!b?.work) return `There is no ${stage[1]} on this map yet.`;
    const most = stagesOf(t, b).length;
    if (Number(stage[2]) > most) return `It has only ${most} stages.`;
    b.work.done = Number(stage[2]);
    return '';
  }
  const [, name, x, y] = BUILDING.exec(line) ?? [];
  if (!name) return 'I cannot read this. Write "street 3,24 to 9,24", "home 5,22 Plain 2" or "kiln 8,30".';
  if (!isKind(name) || name === 'plot')
    return `I do not know "${name}". Homes are "home 5,22 Plain 2". Buildings are: ${Object.keys(
      BUILDING_NAMES,
    )
      .filter((kind) => !['plot', 'family', 'conduit'].includes(kind))
      .join(', ')}.`;
  if (name === 'theatre' && !def.features?.includes('theatre')) return 'Add theatre to features.';
  if (name === 'quarry' && !def.features?.includes('stone')) return 'Add stone to features.';
  const why = whyNot(t, name, Number(x), Number(y));
  if (why) return `${why}.`;
  t.place(name, Number(x), Number(y));
  return '';
}

/** A family that has lived here for a while. A Decent one has bread on its table. */
function moveIn(b: Bld, q: number, floors: number) {
  Object.assign(b, { live: true, q, floors, calm: q ? CALM : 0 });
  Object.assign(b.got, { food: MONTHS_AT_HOME, goods: q > 1 ? MONTHS_AT_HOME : 0 });
  b.pantry = { [q > 1 ? 'bread' : 'grain']: MONTHS_AT_HOME * floors };
  b.meals = q > 1 ? ['bread', 'grain', 'bread'] : ['grain'];
}
/** Months in which nothing bad happened to a home. */
const CALM = 4;
/** What lies on the shelves on the first day, in units. */
const ON_SHELVES: Partial<Record<Kind, Stock>> = {
  food: { grain: 40, bread: 60 },
  goods: { pottery: 30 },
  bakery: { grain: 40, bread: 20 },
  kiln: { clay: 20, wood: 10 },
};

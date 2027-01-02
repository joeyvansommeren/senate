// Reads the plain file of a scenario. A person who is no programmer writes it, so each mistake is said in plain words,
// with the place where it stands, and all of them at once. See docs/guide/write-a-story.md.

import type { Good, Kind, Partner, PlaceName, Stock, ToolName } from '../../sim/types';
import { BREWER } from '../beer';
import { BUILDINGS } from '../buildings';
import { POET, POET_NAMES } from '../episodes/five';
import { RIVER_GATES } from '../episodes/four';
import { GOD_IDS } from '../gods';
import { GOLD_BANKS } from '../gold';
import { ALL_GOODS, GOOD_DEFS, GOODS } from '../goods';
import { GREAT_WORKS, type Great, isGreat } from '../greatWorks';
import { HIGH_WATER } from '../highWater';
import { FREE_MAPS } from '../maps';
import { FREE_PLAY_START } from '../modes';
import { ASIDE_ROOM, type Cases, type EpisodeDef, PARTS, type Part, type TurnDef } from '../sagas/form';
import { isGood, isKind, NOT_YET, SAGA_NAMES, sagaMeasure } from '../sagas/names';
import { SUPPER_COUNTS } from '../supper';
import { MONTH_NAMES } from '../text';
import { PARTNER_DEFS } from '../trade';
import { FLOOD } from '../weather';
import type {
  ChoiceDef,
  Does,
  GuideDef,
  LoanDef,
  MomentDef,
  PersonDef,
  ScenarioDef,
  ScenarioGoal,
  ScenarioMeasure,
  When,
} from './form';
import { FEATURES, takesSomething } from './form';

/** The names in the file, and what each of them counts. */
export const MEASURE_NAMES: Record<string, ScenarioMeasure> = {
  ...POET_NAMES,
  ...SUPPER_COUNTS,
  'short walks': 'shortWalks',
  people: 'people',
  'people in Plain homes': 'plainPeople',
  'Decent homes': 'decentHomes',
  'Comfortable homes': 'comfortableHomes',
  'settled homes': 'settledHomes',
  'months of food': 'foodMonths',
  'temple stages': 'templeStages',
  kilns: 'kilns',
  'house plots': 'housePlots',
  coins: 'coins',
  'loan paid': 'paid',
  'loan left': 'debt',
  'food sent': 'sent',
  'food sold': 'sold',
  'other food sent': 'sentOther',
  'homes in his street': 'streetHomes',
  'street is his': 'streetHeld',
  'hungry months': 'hungryMonths',
  'invited families': 'invited',
  'clay pits': 'clayPits',
  foresters: 'foresters',
  quays: 'quays',
  'pottery by boat': 'potteryByBoat',
  'loads by boat': 'byBoat',
  'other loads by boat': 'otherByBoat',
  'fish sent': 'fishSent',
  'washed gold': 'washed',
  'bags settled': 'bags',
  'wool paid for': 'woolPaid',
  backing: 'backing',
  'bronze struck': 'struck',
  shows: 'shows',
  'last local audience': 'audience',
  'cart road': 'cartRoad',
  'settled homes by the well': 'islandHomes',
  'settled homes on stone': 'pavedHomes',
  vines: 'vines',
  'olive trees': 'oliveTrees',
  'lamp homes': 'lampHomes',
  'wine in stores': 'wineStored',
  'oil in stores': 'oilStored',
  'dry grain': 'dryGrain',
  'dry granaries': 'dryGranaries',
  'low doors': 'lowDoors',
  'hands short': 'handsShort',
  'floods past': 'floodsPast',
};
/** Of the older counts those that a town of a saga moves. The others belong to one story each. */
const IN_A_SAGA = [
  ...['people', 'people in Plain homes', 'Decent homes', 'Comfortable homes', 'settled homes'],
  ...['months of food', 'temple stages', 'kilns', 'coins', 'hungry months', 'food sent', 'other food sent'],
  ...['fish sent', 'clay pits', 'foresters', 'quays', 'shows', 'last local audience'],
  ...['settled homes on stone', 'vines', 'olive trees', 'wine in stores', 'oil in stores'],
];
export const FACES = [
  'lender',
  'baker',
  'potter',
  'brothers',
  'hilarus',
  'salvius',
  'polla',
  'maro',
  'bassa',
  'sabina',
  'ofella',
  'neria',
  'rutilus',
  'naevia',
  'naeviaYoung',
  'naevia20',
  'marcus',
  'marcus18',
  'marcus25',
  'nicon',
  'saturius',
  'himilco',
  'larcius',
  'caesia',
] as const;
const FOODS_OF_FILE: string[] = ALL_GOODS.filter((good) => GOOD_DEFS[good].family);
const PLACES: PlaceName[] = ['gate', 'family', 'clay', 'wood', 'ford', 'fields', 'spring', 'placeA'];
/** Words for one line of the wall or a letter. */
const MOST_WORDS = { line: 45, letter: 55, button: 5, result: 30 };

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
/** A value of a file in words. A block can bring its own "toString", so nobody asks it. */
export const plain = (value: unknown) =>
  typeof value === 'object' && value !== null ? 'a list or a block' : String(value);
/** What a stranger wrote, as part of a message. */
const short = (value: unknown, most = 40) => plain(value).slice(0, most);
/** Nobody reads a list of more than seventy names. The guide for writers has them all. */
const listed = (names: readonly string[]) =>
  names.length <= 70 ? names.join(', ') : `${names.slice(0, 40).join(', ')} and ${names.length - 40} more`;

/** "March 27 BCE" as months, to count with. Undefined if it is no date. */
export function monthOf(text: unknown): number | undefined {
  const [, name, year, era] = /^\s*([A-Za-z]+)\s+(\d{1,4})\s*(BCE|CE)\s*$/.exec(plain(text)) ?? [];
  const month = MONTH_NAMES.findIndex((one) => one.toLowerCase() === name?.toLowerCase());
  if (month < 0 || !Number(year)) return undefined;
  // After December 1 BCE comes January 1 CE. So 1 BCE is -1 and 1 CE is 0: see yearName().
  return (era === 'BCE' ? -Number(year) : Number(year) - 1) * 12 + month;
}

/** What an episode takes from its saga: see data/sagas/read.ts. */
export interface SagaContext {
  id: string;
  /** The name of this file, without its end. */
  file: string;
  people: Record<string, PersonDef>;
  minutes: [number, number];
  line: string;
  /** Answers of earlier episodes that the saga remembers: "boat/kept". */
  earlier: string[];
  remembers: string[];
}
/** The lines that only an episode of a saga has. */
const EPISODE_LINES = [
  ...[
    'faces',
    'number',
    'when',
    'at least',
    'opens',
    'hides',
    'closed',
    'room for',
    'asks',
    'stands',
    'return',
    'afterwards',
    'turn',
    'may count early',
    'scar',
    'flood',
  ],
];
/** So many letters and signs for one word, and so many lines in one list: a file can come from a stranger. */
const MOST_SIGNS = 30;
const MOST_LINES = 200;
/** Nothing in the game is larger, and nobody waits longer than five years for one goal. */
const MOST_COUNT = 1_000_000;
const MOST_MONTHS = 60;
/** The names that every list in the game has by itself. A letter with one of them would seem to have been read. */
const isTaken = (name: string) => name in {};

export interface ScenarioFile {
  /** Nothing is wrong with these, but this version of the game cannot do them. */
  notYet: string[];
  def: ScenarioDef | null;
  /** What could be read, also when something is wrong. */
  draft: ScenarioDef;
  problems: string[];
}
export function readScenario(raw: unknown, saga?: SagaContext): ScenarioFile {
  const problems: string[] = [];
  const notYet: string[] = [];
  // A word of a stranger can be as long as a book.
  const say = (at: string, what: string) =>
    problems.push(`${short(at, 80)}: ${what.replace(/"([^"]{60,})"/g, (_, long) => `"${short(long)}…"`)}`);
  /** True if this name belongs to a later step. */
  const isLater = (name: string, at: string) => {
    if (!saga || !Object.hasOwn(NOT_YET, name)) return false;
    notYet.push(`${at}, ${name}: ${NOT_YET[name]}`);
    return true;
  };

  // ---------- small readers ----------
  const fieldsAt = (value: unknown, at: string, known: string[]): Fields => {
    if (value === undefined || value === null) return {};
    if (!isFields(value)) {
      say(at, 'Here belongs a block with names, for example "coins: 500".');
      return {};
    }
    for (const key of Object.keys(value))
      if (!known.includes(key) && !isLater(key, at))
        say(at, `I do not know "${short(key)}". Here I know: ${listed(known)}.`);
    return value;
  };
  const text = (value: unknown, at: string, mostWords = 0): string => {
    if (typeof value !== 'string' || !value.trim()) {
      say(at, 'There is no text here.');
      return '';
    }
    const words = value.trim().split(/\s+/).length;
    if (value.length > (mostWords || 60) * MOST_SIGNS) say(at, 'This text is far too long.');
    if (mostWords && words > mostWords) say(at, `This has ${words} words. The most is ${mostWords}.`);
    return value.trim().replace(/\s*\n\s*/g, ' ');
  };
  const count = (value: unknown, at: string, least = 0): number => {
    if (typeof value === 'number' && Math.abs(value) > MOST_COUNT) {
      say(at, `This number is too large. The most is ${MOST_COUNT}.`);
      return Math.max(1, least);
    }
    if (typeof value === 'number' && Number.isInteger(value) && value >= least) return value;
    say(
      at,
      `"${plain(value)}" is no whole number${least > Number.MIN_SAFE_INTEGER ? ` from ${least} on` : ''}.`,
    );
    return Math.max(1, least);
  };
  const anyNumber = (value: unknown, at: string) => count(value, at, Number.MIN_SAFE_INTEGER);
  const listAt = (value: unknown, at: string): unknown[] => {
    if (value === undefined || value === null) return [];
    if (Array.isArray(value)) {
      if (value.length > MOST_LINES) say(at, `This list has more than ${MOST_LINES} lines.`);
      return value.slice(0, MOST_LINES);
    }
    say(at, 'Here belongs a list. Begin each line of it with "- ".');
    return [];
  };
  const oneOf = <T extends string>(value: unknown, at: string, names: readonly T[]): T => {
    if (names.includes(value as T)) return value as T;
    if (!isLater(plain(value), at)) say(at, `"${short(value)}" is not known. Choose from: ${listed(names)}.`);
    return names[0];
  };
  const stock = (value: unknown, at: string): Stock =>
    Object.fromEntries(
      Object.entries(fieldsAt(value, at, GOODS)).map(([good, n]) => [
        good as Good,
        count(n, `${at}, ${good}`),
      ]),
    );

  const file = fieldsAt(raw, 'the file', [
    ...['id', 'name', 'line', 'minutes', 'map', 'starts', 'ends', 'coins', 'stock', 'cards', 'people'],
    ...[
      'town',
      'features',
      'cart to',
      'after',
      'loan',
      'partners',
      'may sell',
      'pays',
      'fire',
      'goals',
      'counts',
      'early count',
      'guide',
      'moments',
      'won',
      'lost',
    ],
    ...(saga ? EPISODE_LINES : []),
  ]);

  // ---------- dates and conditions ----------
  const start = monthOf(file.starts);
  if (start === undefined) say('starts', `"${plain(file.starts)}" is no date. Write it like "March 27 BCE".`);
  const since = (value: unknown, at: string): number => {
    const month = monthOf(value);
    if (month === undefined) say(at, `"${plain(value)}" is no date. Write it like "November 24 BCE".`);
    else if (start !== undefined && month < start) say(at, `${plain(value)} is before the scenario starts.`);
    return (month ?? 0) - (start ?? 0);
  };
  const from = start ?? 0;
  const months = since(file.ends, 'ends');
  const people = saga ? grown(saga.people) : readPeople();
  const moments = listAt(file.moments, 'moments');
  const momentIds = moments.map((one) => plain(isFields(one) ? one.id : ''));
  const answers = moments.flatMap((one, i) =>
    isFields(one) && Array.isArray(one.answers)
      ? one.answers.map((answer) => `${momentIds[i]}/${isFields(answer) ? plain(answer.id) : ''}`)
      : [],
  );
  // What a moment remembers can be asked for like an answer.
  for (const one of moments) if (saga && isFields(one) && one.remember) answers.push(plain(one.remember));
  answers.push(...(saga?.earlier ?? []));
  const goalIds = [
    ...listAt(file.goals, 'goals'),
    ...(isFields(file.turn) ? listAt(file.turn.new, 'turn, new') : []),
  ].map((one) => plain(isFields(one) ? one.id : ''));
  const features = listAt(file.features, 'features').map((item) => oneOf(item, 'features', FEATURES));
  /** "portunus stages" and its like: too many to list. */
  const stageNames = (value: unknown) =>
    isFields(value) ? Object.keys(value).filter((name) => sagaMeasure(name)) : [];
  const measures = (value: unknown, at: string) =>
    Object.fromEntries(
      Object.entries(
        fieldsAt(
          value,
          at,
          saga
            ? [...Object.keys(MEASURE_NAMES), ...SAGA_NAMES, ...stageNames(value)]
            : Object.keys(MEASURE_NAMES),
        ),
      ).map(([name, n]) => {
        const key = MEASURE_NAMES[name] ?? sagaMeasure(name);
        if (saga && Object.hasOwn(MEASURE_NAMES, name) && !IN_A_SAGA.includes(name) && !isLater(name, at))
          say(at, `A saga does not count "${name}". Use one of: ${listed(IN_A_SAGA)}.`);
        if (Object.hasOwn(POET_NAMES, name) && file.id !== POET) say(at, 'Only the poet keeps this count.');
        if ((key === 'cartRoad' || key === 'islandHomes') && file['cart to'] === undefined)
          say(at, 'A cart road needs a destination. Give a street under "cart to".');
        if (Object.hasOwn(SUPPER_COUNTS, name) && !features.includes('beer'))
          say(at, 'Add beer to features.');
        if (
          ['dryGrain', 'dryGranaries', 'lowDoors', 'handsShort', 'floodsPast'].includes(key) &&
          !features.includes('flood') &&
          !isLater(name, at)
        )
          say(at, 'Add flood to features.');
        if (key === 'pavedHomes' && !features.includes('stone')) say(at, 'Add stone to features.');
        if ((key === 'washed' || key === 'backing') && !features.includes('gold'))
          say(at, 'Add gold to features.');
        if (['bags', 'woolPaid', 'struck', 'backing'].includes(key) && !features.includes('coin'))
          say(at, 'Add coin to features.');
        if (
          ['vines', 'oliveTrees', 'lampHomes', 'wineStored', 'oilStored'].includes(key) &&
          !features.includes('vines')
        )
          say(at, 'Add vines to features.');
        if ((key === 'shows' || key === 'audience') && !features.includes('theatre'))
          say(at, 'Add theatre to features.');
        return [key ?? name, anyNumber(n, `${at}, ${name}`)];
      }),
    );
  const chosen = (value: unknown, at: string): string[] =>
    (Array.isArray(value) ? value : [value]).map((one) => {
      if (!answers.includes(plain(one)))
        say(at, `No letter has the answer "${plain(one)}". There are: ${listed(answers) || 'none'}.`);
      return plain(one);
    });
  function when(value: unknown, at: string): When {
    const known = ['river', 'date', 'until', 'at least', 'at most', 'after', 'chosen', 'not chosen'];
    if (saga) known.push('goal done', 'goal lost');
    const goalCalled = (name: unknown, here: string) => {
      if (!goalIds.includes(plain(name)))
        say(here, `There is no goal "${short(name)}". There are: ${listed(goalIds)}.`);
      return plain(name);
    };
    const now = fieldsAt(value, at, known);
    const [, moment, n] = /^(.+?)\s*\+\s*(\d+)\s*months?$/.exec(plain(now.after ?? '')) ?? [];
    if (now.after !== undefined && !moment)
      say(`${at}, after`, `Write it like "offer + 3 months", and not "${plain(now.after)}".`);
    else if (moment && !momentIds.includes(moment))
      say(`${at}, after`, `There is no moment "${moment}". There are: ${listed(momentIds)}.`);
    if (saga && moment && !(Number(n) < months))
      say(`${at}, after`, 'The episode is over by then, so nobody ever sees it.');
    return {
      ...(now.river !== undefined && {
        river: oneOf(now.river, `${at}, river`, [...RIVER_GATES, 'unknown'] as const),
      }),
      ...(now.date !== undefined && { from: since(now.date, `${at}, date`) }),
      ...(now.until !== undefined && { until: since(now.until, `${at}, until`) }),
      ...(now['at least'] !== undefined && { least: measures(now['at least'], `${at}, at least`) }),
      ...(now['at most'] !== undefined && { most: measures(now['at most'], `${at}, at most`) }),
      ...(moment && { after: { moment, months: Number(n) } }),
      ...(now.chosen !== undefined && { chosen: chosen(now.chosen, `${at}, chosen`) }),
      ...(now['not chosen'] !== undefined && {
        notChosen: chosen(now['not chosen'], `${at}, not chosen`),
      }),
      ...(now['goal done'] !== undefined && { goalDone: goalCalled(now['goal done'], `${at}, goal done`) }),
      ...(now['goal lost'] !== undefined && { goalLost: goalCalled(now['goal lost'], `${at}, goal lost`) }),
    };
  }
  function does(value: unknown, at: string): Does {
    const now = fieldsAt(value, at, [
      ...['coins', 'loan', 'food', 'families', 'street', 'ends', 'lender'],
      ...(saga ? ['boat', ...ALL_GOODS] : []),
    ]);
    const isLeaving = saga && Number(now.families) < 0;
    const goods = Object.entries(now).filter(([name]) => saga && isGood(name));
    for (const [name] of Object.entries(now))
      if (saga && ['loan', 'street', 'lender', 'ends'].includes(name))
        say(
          `${at}, ${name}`,
          'A saga has no loan of its own. Who wants coins can ask the lenders of the town.',
        );
    if (now.street !== undefined && now.street !== 'free') say(`${at}, street`, 'Only "free" is possible.');
    if (now.street !== undefined && !isFields(file.loan))
      say(`${at}, street`, 'There is no loan, so nobody holds a street.');
    if (now.loan !== undefined && !isFields(file.loan)) say(`${at}, loan`, 'There is no loan in this file.');
    return {
      ...(now.coins !== undefined && { coins: anyNumber(now.coins, `${at}, coins`) }),
      ...(now.loan !== undefined && { debt: anyNumber(now.loan, `${at}, loan`) }),
      ...(now.food !== undefined && { food: anyNumber(now.food, `${at}, food`) }),
      ...(now.families !== undefined && {
        families: isLeaving
          ? anyNumber(now.families, `${at}, families`)
          : count(now.families, `${at}, families`, 1),
      }),
      ...(now.boat !== undefined && { boat: count(now.boat, `${at}, boat`, 1) }),
      ...(now.street !== undefined && { freesStreet: true }),
      ...(now.lender !== undefined && { lender: oneOf(now.lender, `${at}, lender`, Object.keys(people)) }),
      ...(now.ends !== undefined && { ends: since(now.ends, `${at}, ends`) }),
      ...(goods.length && {
        goods: Object.fromEntries(goods.map(([good, n]) => [good, anyNumber(n, `${at}, ${good}`)])),
      }),
    };
  }

  // ---------- the parts ----------
  function readPeople(): Record<string, PersonDef> {
    if (!isFields(file.people)) return {};
    return Object.fromEntries(
      Object.entries(file.people).map(([id, value]) => {
        const at = `people, ${id}`;
        const one = fieldsAt(value, at, ['name', 'who', 'face']);
        return [
          id,
          {
            name: text(one.name, `${at}, name`),
            who: text(one.who, `${at}, who`, 6),
            face: oneOf(one.face, `${at}, face`, FACES),
          },
        ];
      }),
    );
  }
  /** Years pass between two episodes. So an episode may give somebody of the saga another face: "faces: { naevia: naeviaYoung }". */
  function grown(all: Record<string, PersonDef>): Record<string, PersonDef> {
    if (file.faces === undefined) return all;
    const faces = fieldsAt(file.faces, 'faces', Object.keys(all));
    return Object.fromEntries(
      Object.entries(all).map(([id, one]) => [
        id,
        faces[id] === undefined ? one : { ...one, face: oneOf(faces[id], `faces, ${id}`, FACES) },
      ]),
    );
  }
  function loan(): LoanDef | undefined {
    if (file.loan === undefined) return undefined;
    const now = fieldsAt(file.loan, 'loan', [
      ...['from', 'coins', 'part', 'street', 'street costs', 'street back at'],
    ]);
    const from = oneOf(now.from, 'loan, from', Object.keys(people));
    const [, ...corners] =
      /^\s*(\d+)\s*,\s*(\d+)\s+to\s+(\d+)\s*,\s*(\d+)\s*$/.exec(plain(now.street ?? '')) ?? [];
    if (now.street !== undefined && !corners.length)
      say('loan, street', 'Write two corners of the map, like "13,24 to 31,24".');
    return {
      from,
      coins: count(now.coins, 'loan, coins', 1),
      part: count(now.part, 'loan, part', 1),
      ...(corners.length && { street: corners.map(Number) as LoanDef['street'] }),
      ...(now['street costs'] !== undefined && {
        streetCosts: count(now['street costs'], 'loan, street costs', 1),
      }),
      ...(now['street back at'] !== undefined && {
        streetBackAt: count(now['street back at'], 'loan, street back at', 1),
      }),
    };
  }
  function checkNames(list: { id: string }[], at: (n: number) => string) {
    const seen = new Set<string>();
    list.forEach(({ id }, i) => {
      if (seen.has(id))
        say(at(i + 1), `The name "${id}" is already in use here. Give this line a different id.`);
      seen.add(id);
    });
  }
  function goal(value: unknown, i: number): ScenarioGoal {
    if (saga) return sagaGoal(value, `goals, number ${i + 1}`);
    const at = `goals, number ${i + 1}`;
    const now = fieldsAt(value, at, ['id', 'text', 'main', 'at least', 'never more than', 'chosen']);
    const id = text(now.id, `${at}, id`);
    const base = { id, text: text(now.text, `${at}, text`, 8), main: now.main === true };
    const ways = ['at least', 'never more than', 'chosen'].filter((name) => now[name] !== undefined);
    if (ways.length !== 1) say(at, 'A goal needs just one of "at least", "never more than" and "chosen".');
    if (now.chosen !== undefined)
      return { ...base, measure: 'people', of: 1, chosen: chosen(now.chosen, `${at}, chosen`)[0] };
    const [name = 'at least'] = ways;
    const all = Object.entries(measures(now[name], `${at}, ${name}`));
    if (all.length !== 1) say(at, `Under "${name}" stands one thing to count.`);
    const [measure, of] = (all[0] ?? ['people', 1]) as [ScenarioMeasure, number];
    return { ...base, measure, of, ...(name === 'never more than' && { atMost: true }) };
  }
  /** What a goal of a saga counts: one thing, or several goods under one name. */
  function wanted(now: Fields, at: string): Pick<ScenarioGoal, 'measure' | 'of' | 'parts'> | undefined {
    const parts: NonNullable<ScenarioGoal['parts']> = [];
    const each = (name: string, known: readonly string[], measure: (one: string) => ScenarioMeasure) => {
      if (now[name] === undefined) return;
      for (const [one, n] of Object.entries(fieldsAt(now[name], `${at}, ${name}`, [...known])))
        if (known.includes(one))
          parts.push({ measure: measure(one), of: count(n, `${at}, ${name}, ${one}`, 1) });
    };
    each('made in a year', ALL_GOODS, (good) => `made:${good as Good}`);
    each('set aside', ['food', ...ALL_GOODS], (good) => `aside:${good as Good}`);
    each('sent home', ALL_GOODS, (good) => `home:${good as Good}`);
    each('great work', GREAT_WORKS, (kind) => `stages:${kind as Good & Kind}` as ScenarioMeasure);
    if (now.feast !== undefined)
      parts.push({ measure: `feast:${oneOf(now.feast, `${at}, feast`, GOD_IDS)}`, of: 1 });
    for (const [name, n] of Object.entries(now)) {
      const measure = sagaMeasure(name);
      if (measure) parts.push({ measure, of: count(n, `${at}, ${name}`, 1) });
    }
    if (now['at least'] !== undefined)
      for (const [name, of] of Object.entries(measures(now['at least'], `${at}, at least`)))
        parts.push({ measure: name as ScenarioMeasure, of });
    if (!parts.length) return undefined;
    const of = parts.reduce((sum, part) => sum + part.of, 0);
    const goods = parts.flatMap((part) => (part.measure.startsWith('aside:') ? [part.measure.slice(6)] : []));
    const hasFood = goods.includes('food') && goods.some((good) => FOODS_OF_FILE.includes(good));
    if (hasFood || (goods.includes('all') && goods.length > 1))
      say(at, 'One load counts twice here. Ask for "food", or for each food by its name.');
    if (goods.length && of > ASIDE_ROOM)
      say(at, `The boat carries ${ASIDE_ROOM} loads, and this asks for ${of}.`);
    return { measure: parts[0].measure, of, ...(parts.length > 1 && { parts }) };
  }
  const WAYS = ['made in a year', 'set aside', 'sent home', 'great work', 'feast', 'at least'];
  function sagaGoal(value: unknown, at: string): ScenarioGoal {
    const own = isFields(value) ? Object.keys(value).filter((name) => sagaMeasure(name)) : [];
    const before = notYet.length;
    const now = fieldsAt(value, at, [
      ...['id', 'text', 'main', 'once', 'held', 'before', 'or', 'easier', 'never more than', 'chosen'],
      ...WAYS,
      ...own,
    ]);
    const id = text(now.id, `${at}, id`);
    const [, held] = /^(\d+)\s*months?$/.exec(plain(now.held ?? '')) ?? [];
    if (now.held !== undefined && !held && !isFields(now.held))
      say(`${at}, held`, 'Write it like "12 months".');
    if (held && (Number(held) < 1 || Number(held) > MOST_MONTHS))
      say(`${at}, held`, `Ask for at most ${MOST_MONTHS} months.`);
    // "held: { light burns: 12 }"
    if (isFields(now.held)) measures(now.held, `${at}, held`);
    const base = {
      id,
      text: text(now.text, `${at}, text`, 8),
      main: now.main === true,
      ...(now.once === true && { once: true as const }),
      ...(held && { months: Number(held) }),
      ...(now.before !== undefined && { before: since(now.before, `${at}, before`) }),
      ...(now.or !== undefined && { or: when(now.or, `${at}, or`) }),
    };
    const ways = [...WAYS, ...own, 'never more than', 'chosen'].filter((name) => now[name] !== undefined);
    if (ways.length !== 1) {
      if (notYet.length === before) say(at, 'A goal needs just one thing to count.');
      return { ...base, measure: 'people', of: 1 };
    }
    if (now.chosen !== undefined) {
      const list = chosen(now.chosen, `${at}, chosen`);
      return { ...base, measure: 'people', of: 1, chosen: list[0], ...(list.length > 1 && { anyOf: list }) };
    }
    if (now['never more than'] !== undefined) {
      const [[measure, of] = ['people', 1]] = Object.entries(
        measures(now['never more than'], `${at}, never more than`),
      );
      return { ...base, measure: measure as ScenarioMeasure, of, atMost: true };
    }
    const wish = wanted(now, at) ?? { measure: 'people' as const, of: 1 };
    if (held && wish.parts) say(`${at}, held`, 'Only one thing can be held for some months.');
    let easier: ScenarioGoal['easier'];
    if (now.easier !== undefined) {
      const here = `${at}, easier`;
      const less = fieldsAt(now.easier, here, ['if', ...WAYS]);
      const some = wanted(less, here);
      if (some)
        easier = {
          when: when(less.if, `${here}, if`),
          measure: some.measure,
          of: some.of,
          parts: some.parts,
        };
      else say(here, 'Say when with "if", and then how much less.');
    }
    return { ...base, ...wish, ...(easier && { easier }) };
  }
  function guide(value: unknown, i: number): GuideDef {
    const at = `guide, number ${i + 1}`;
    const now = fieldsAt(value, at, ['say', 'task', 'until', 'tool', 'place']);
    const tools = [...Object.keys(BUILDINGS), 'street', 'round', 'remove'] as ToolName[];
    if (features.includes('beer')) tools.push('bench');
    return {
      say: text(now.say, `${at}, say`, 25),
      task: text(now.task, `${at}, task`, 16),
      until: when(now.until, `${at}, until`),
      ...(now.tool !== undefined && { tool: oneOf(now.tool, `${at}, tool`, tools) }),
      ...(now.place !== undefined && { place: oneOf(now.place, `${at}, place`, PLACES) }),
    };
  }
  function moment(value: unknown, i: number): MomentDef {
    const id = momentIds[i];
    const at = `moments, number ${i + 1}${id ? ` (${id})` : ''}`;
    const now = fieldsAt(value, at, [
      'id',
      'when',
      'from',
      'says',
      'carried',
      'answers',
      'again after',
      'does',
      ...(saga ? ['remember', 'old news', 'year of'] : []),
    ]);
    if (now.remember !== undefined && !/^\w+\/\w+$/.test(plain(now.remember)))
      say(`${at}, remember`, 'Write it like "himilco/came".');
    text(now.id, `${at}, id`);
    if (saga && isTaken(id)) say(at, `"${short(id)}" is a word of the machine. Choose another name.`);
    if (momentIds.indexOf(id) !== i) say(at, `"${id}" is there twice. Each moment needs its own id.`);
    if (!isFields(now.when)) say(`${at}, when`, 'When does this happen? Give a date or a condition.');
    if (now['year of'] !== undefined && now['old news'] === undefined)
      say(
        `${at}, year of`,
        'Its day may be over before this episode begins. Write "old news" for that case.',
      );
    const isLetter = now.from !== undefined;
    const carried =
      now.carried === undefined
        ? undefined
        : fieldsAt(now.carried, `${at}, carried`, ['temple', 'counted', 'says', 'food']);
    if (carried && (!isLetter || !file.after))
      say(at, 'Only a letter in a later episode can use the earlier count.');
    const list = listAt(now.answers, `${at}, answers`);
    if (list.length && !isLetter) say(at, 'Only a letter has answers. Say who writes it with "from".');
    if (list.length > 3) say(at, 'Three answers are the most.');
    const [, n] = /^(\d+)\s*months?$/.exec(plain(now['again after'] ?? '')) ?? [];
    if (now['again after'] !== undefined && !n) say(`${at}, again after`, 'Write it like "12 months".');
    if (saga && n && !(Number(n) < months)) say(`${at}, again after`, 'The episode is over by then.');
    const choices = list.map((one, k): ChoiceDef => {
      const here = `${at}, answer ${k + 1}`;
      const answer = fieldsAt(one, here, ['id', 'button', 'does', 'then']);
      return {
        id: text(answer.id, `${here}, id`),
        button: text(answer.button, `${here}, button`, MOST_WORDS.button),
        does: does(answer.does, `${here}, does`),
        ...(answer.then !== undefined && { tells: text(answer.then, `${here}, then`, MOST_WORDS.result) }),
      };
    });
    checkNames(choices, (n) => `${at}, answer ${n}, id`);
    if (choices.length && choices.every(({ does }) => takesSomething(does)))
      say(
        `${at}, answers`,
        'Give the player one answer that costs neither coins nor food, and that sends nobody away. Otherwise the clock can stop here.',
      );
    const words = told(now.says, `${at}, says`, isLetter ? MOST_WORDS.letter : MOST_WORDS.line);
    return {
      id,
      when: when(now.when, `${at}, when`),
      says: words.say,
      ...(words.cases && { cases: words.cases }),
      ...(now['year of'] !== undefined && { yearOf: count(now['year of'], `${at}, year of`, 1) }),
      ...(now['old news'] !== undefined && {
        oldNews: text(now['old news'], `${at}, old news`, MOST_WORDS.line),
      }),
      ...(carried && {
        carried: {
          temple: text(carried.temple, `${at}, carried, temple`),
          counted: text(carried.counted, `${at}, carried, counted`),
          says: text(carried.says, `${at}, carried, says`, MOST_WORDS.letter),
          food: count(carried.food, `${at}, carried, food`, 1),
        },
      }),
      ...(isLetter && { from: oneOf(now.from, `${at}, from`, Object.keys(people)) }),
      ...(n && { again: Number(n) }),
      does: does(now.does, `${at}, does`),
      choices,
      ...(now.remember !== undefined && { remember: plain(now.remember) }),
    };
  }
  function partners(): ScenarioDef['partners'] {
    if (file.partners === undefined) return undefined;
    if (saga) return undefined;
    const now = fieldsAt(file.partners, 'partners', Object.keys(PARTNER_DEFS));
    return Object.fromEntries(
      Object.entries(now).map(([name, value]) => {
        const one = fieldsAt(value, `partners, ${name}`, ['buys', 'sells', 'comes']);
        if (one.comes !== undefined && one.comes !== 'only by boat')
          say(
            `partners, ${name}, comes`,
            'Only "only by boat" is possible. Without this line he has a cart too.',
          );
        if (one.comes !== undefined && !PARTNER_DEFS[name as Partner]?.hasBarge)
          say(`partners, ${name}, comes`, 'This partner has no boat.');
        const list = (way: 'buys' | 'sells') =>
          one[way] !== undefined && { [way]: stock(one[way], `partners, ${name}, ${way}`) };
        return [
          name,
          { ...list('buys'), ...list('sells'), ...(one.comes !== undefined && { onlyBoat: true as const }) },
        ];
      }),
    );
  }

  // ---------- what only an episode has ----------
  function readEpisode({ id: sagaId, file: name }: SagaContext): {
    def: EpisodeDef;
    town: string;
    coins?: number;
  } {
    const partsAt = (value: unknown, at: string) =>
      listAt(value, at).flatMap((one) =>
        PARTS.includes(one as Part) ? [one as Part] : later(one, at, PARTS),
      );
    const later = (one: unknown, at: string, known: readonly string[]): never[] => {
      // What this town has always is no mistake, but a line that does nothing.
      if (!isLater(plain(one), at)) say(at, `"${short(one)}" is not known. Choose from: ${listed(known)}.`);
      return [];
    };
    const kindsAt = (value: unknown, at: string) =>
      listAt(value, at).flatMap((one) =>
        isKind(plain(one)) ? [one as Kind] : later(one, at, ['a building, such as quarry']),
      );
    const town = file.town === 'home' ? ('home' as const) : ('new' as const);
    if (town === 'home' && (file.map !== undefined || file.coins !== undefined || file.stock !== undefined))
      say('town', 'The player brings his own town. So leave out map, coins and stock.');
    const { coins: least, ...others } = isFields(file['at least']) ? file['at least'] : {};
    const coins = least === undefined ? undefined : count(least, 'at least, coins');
    if (((from % 12) + 12) % 12 !== 2) say('starts', 'Every episode begins in March.');
    const away = Object.entries(fieldsAt(file.partners, 'partners', Object.keys(PARTNER_DEFS))).flatMap(
      ([partner, value]) => {
        const at = `partners, ${partner}`;
        const now = fieldsAt(value, at, ['away']);
        const [, first, last] = /^(.+?) to (.+)$/.exec(plain(now.away)) ?? [];
        if (!last) {
          say(at, 'Write it like "away: March 4 CE to May 4 CE".');
          return [];
        }
        return [
          {
            partner: partner as Partner,
            from: since(first, `${at}, away`),
            until: since(last, `${at}, away`),
          },
        ];
      },
    );
    const asks = fieldsAt(file.asks, 'asks', GREAT_WORKS);
    const scar = file.scar === undefined ? undefined : fieldsAt(file.scar, 'scar', ['says', 'start']);
    if (scar?.start !== undefined)
      notYet.push('scar, start: What a scar costs is not decided yet. The sentence is kept.');
    return {
      town,
      coins,
      def: {
        saga: sagaId,
        file: name,
        number: count(file.number, 'number', 1),
        ...(file.when !== undefined && { when: when(file.when, 'when') }),
        town,
        atLeast: measures(others, 'at least'),
        opens: partsAt(file.opens, 'opens'),
        hides: partsAt(file.hides, 'hides'),
        closed: kindsAt(file.closed, 'closed'),
        roomFor: kindsAt(file['room for'], 'room for'),
        asks: Object.fromEntries(
          Object.entries(asks)
            .filter(([kind]) => isGreat(kind as Kind))
            .map(([kind, value]) => [
              kind,
              count(fieldsAt(value, `asks, ${kind}`, ['people']).people, `asks, ${kind}, people`, 1),
            ]),
        ),
        ...(file.stock === 'what was set aside' && { stockAside: true as const }),
        ...(file.stands !== undefined && { stands: standsFor(town) }),
        away,
        returns: listAt(file.return, 'return').map((one, i) => {
          const at = `return, number ${i + 1}`;
          const now = fieldsAt(one, at, ['at', 'say', 'when', 'puts']);
          const place = plain(now.at);
          if (!isKind(place) && !(PLACES as string[]).includes(place))
            say(at, `"${short(place)}" is no building and no place.`);
          return {
            at: place,
            say: text(now.say, `${at}, say`, 25),
            ...(now.when !== undefined && { when: when(now.when, `${at}, when`) }),
            ...(now.puts !== undefined && { puts: oneOf(now.puts, `${at}, puts`, ['bench'] as const) }),
          };
        }),
        ...(file.afterwards !== undefined && { afterwards: readAfterwards(town) }),
        ...(file.turn !== undefined && { turn: readTurn() }),
        ...(file['may count early'] === true && { mayCountEarly: true as const }),
        ...(scar && { scar: scarOf(scar.says) }),
        cards: {},
      },
    };
  }
  /** "stands: { lighthouse: what was sent home }" */
  function standsFor(town: 'new' | 'home'): Great {
    const [[kind, what] = ['', '']] = Object.entries(fieldsAt(file.stands, 'stands', GREAT_WORKS));
    if (town === 'new') say('stands', 'Only his own town can have what the other one sent.');
    if (plain(what) !== 'what was sent home')
      say('stands', 'Write it like "stands: { lighthouse: what was sent home }".');
    return kind as Great;
  }
  /** A town that the player leaves again. */
  function readAfterwards(town: 'new' | 'home'): EpisodeDef['afterwards'] {
    const at = 'afterwards';
    const now = fieldsAt(file.afterwards, at, ['name', 'sends']);
    if (town === 'home') say(at, 'Only a town that the player leaves again has this line.');
    const sends = listAt(now.sends, `${at}, sends`).map((one, i) => {
      const here = `${at}, sends, number ${i + 1}`;
      const line = fieldsAt(one, here, ['when', ...ALL_GOODS]);
      const goods = Object.entries(line).filter(([name]) => name !== 'when');
      return {
        when: line.when === undefined ? {} : when(line.when, `${here}, when`),
        goods: Object.fromEntries(goods.map(([good, n]) => [good, count(n, `${here}, ${good}`, 1)])),
      };
    });
    const last = sends.at(-1);
    if (last && Object.keys(last.when).length)
      say(`${at}, sends`, 'The last line has no "when". It is true when no other one is.');
    return { name: text(now.name, `${at}, name`, 5), sends };
  }
  const scarOf = (value: unknown): EpisodeDef['scar'] => {
    const { say: says, cases } = told(value, 'scar, says', 25);
    return { says, ...(cases && { cases }) };
  };
  /** One text, or in a saga a list of cases: "- when: { at least: { port stages: 2 } }" with its "say". The last one is for all others. */
  function told(value: unknown, at: string, most: number): { say: string; cases?: Cases } {
    if (!saga || !Array.isArray(value)) return { say: text(value, at, most) };
    const cases = value.slice(0, 6).map((one, i) => {
      const here = `${at}, case ${i + 1}`;
      const now = fieldsAt(one, here, ['when', 'say']);
      const isLast = i === value.length - 1;
      if (isLast !== (now.when === undefined))
        say(here, isLast ? 'The last case has no "when". It is for all others.' : 'Say when this is true.');
      return {
        when: isLast ? {} : when(now.when, `${here}, when`),
        say: text(now.say, `${here}, say`, most),
      };
    });
    return { say: cases.at(-1)?.say ?? text('', at), cases };
  }
  function thanksLine() {
    const { say: line, cases } = told(thanks.line, 'won, thanks, line', 30);
    return { line, ...(cases && { cases }) };
  }
  function readTurn(): TurnDef {
    const now = fieldsAt(file.turn, 'turn', ['when', 'gone', 'new']);
    const old = listAt(file.goals, 'goals').map((one) => plain(isFields(one) ? one.id : ''));
    const gone = listAt(now.gone, 'turn, gone').map(plain);
    for (const one of gone)
      if (!old.includes(one))
        say('turn, gone', `There is no goal "${short(one)}". There are: ${listed(old)}.`);
    const fresh = listAt(now.new, 'turn, new').map((one, i) => sagaGoal(one, `turn, new, number ${i + 1}`));
    if (gone.length !== 1 || fresh.length !== 1) say('turn', 'One goal goes and one comes.');
    const turns = when(now.when, 'turn, when');
    // The letter that brings it has a day of its own.
    const letter = moments.find((one) => isFields(one) && one.id === turns.after?.moment);
    const date = isFields(letter) && isFields(letter.when) ? letter.when.date : undefined;
    const month = turns.from ?? (date === undefined ? undefined : since(date, 'turn') + turns.after!.months);
    if (month === undefined) say('turn, when', 'Give a date, or a letter that has one.');
    else if (month < 3 || month > months - 3)
      say('turn, when', 'Not in the first three months and not in the last three.');
    return { when: turns, gone, new: fresh };
  }

  // ---------- all together ----------
  // The last episode may leave its last page to the endings of the saga.
  const hasEndings = saga && file.won === undefined && file.lost === undefined;
  if (hasEndings) notYet.push('won, lost: Endings of a whole saga come with step 9.');
  const LATER = { title: '-', say: '-', thanks: { who: '-', line: '-' } };
  const won = fieldsAt(hasEndings ? LATER : file.won, 'won', ['title', 'say', 'you', 'thanks']);
  const lost = fieldsAt(hasEndings ? { title: '-', say: '-' } : file.lost, 'lost', ['title', 'say']);
  const thanks = fieldsAt(won.thanks, 'won, thanks', ['who', 'line']);
  const cardCases: Record<number, Cases> = {};
  const cards = listAt(file.cards, 'cards').map((card, i) => {
    const { say: one, cases } = told(card, `cards, number ${i + 1}`, 40);
    if (cases) cardCases[i] = cases;
    return one;
  });
  if (!cards.length)
    say('cards', 'Begin with one to three cards: who am I, what happens, what do I do first.');
  const episode = saga && readEpisode(saga);
  if (episode) episode.def.cards = cardCases;
  const goals = listAt(file.goals, 'goals').map(goal);
  checkNames(goals, (n) => `goals, number ${n}, id`);
  if (saga) {
    const fresh = episode?.def.turn?.new ?? [];
    checkNames([...goals, ...fresh], (n) => (n <= goals.length ? `goals, number ${n}, id` : 'turn, new, id'));
    for (const { id: name } of [...goals, ...fresh])
      if (isTaken(name)) say('goals', `"${name}" is a word of the machine. Choose another name.`);
    const gone = episode?.def.turn?.gone ?? [];
    const asksGoods = ({ measure, parts }: ScenarioGoal) =>
      [{ measure }, ...(parts ?? [])].some((part) => part.measure.startsWith('aside:'));
    const before = goals.filter(asksGoods);
    const after = [...before.filter(({ id: name }) => !gone.includes(name)), ...fresh.filter(asksGoods)];
    if (before.length > 1 || after.length > 1) say('goals', 'Goods are set aside for one goal at a time.');
  }
  if (!goals.some(({ main }) => main))
    say('goals', 'One goal needs "main: true". Without it nobody can win.');
  if (saga)
    for (const name of [
      'id',
      'loan',
      'features',
      'cart to',
      'after',
      'pays',
      'may sell',
      'counts',
      'early count',
      'people',
      'fire',
    ])
      if (file[name] !== undefined)
        say(name, 'A saga does not know this line. Its town has the rules of a free town.');
  const id = saga ? `${saga.id}/${saga.file}` : text(file.id, 'id');
  if (!saga)
    if (!/^[a-z][a-z0-9-]*$/.test(id))
      say('id', 'Use only small letters, numbers and "-", for example "dry-year".');
  const [, least, most] = /^(\d+)\s*to\s*(\d+)$/.exec(plain(file.minutes)) ?? [];
  if (!most && !saga) say('minutes', 'Write it like "50 to 70".');
  // Some readers of such files make "false" of "no", and others keep the word.
  if (file.fire !== undefined && file.fire !== false && file.fire !== 'no')
    say('fire', 'Only "no" is possible. Without this line a town can burn after its first two years.');
  if (file.counts !== undefined && file.counts !== 'on the last day')
    say('counts', 'Only "on the last day" is possible. Without this line the last goal ends the game.');
  const earlyCount =
    file['early count'] === undefined ? undefined : count(file['early count'], 'early count', 2);
  if (earlyCount && (!file.counts || file.after !== undefined || earlyCount >= months))
    say('early count', 'Allow time before a fixed last day. Use "counts: on the last day" without "after".');
  const town =
    saga && !isFields(file.town) && !Array.isArray(file.town) ? [] : listAt(file.town, 'town').map(plain);
  if (saga && typeof file.town === 'string' && file.town !== 'home')
    say('town', 'Write "home" for the town of the player, or a list for a new one.');
  const map = FREE_MAPS.find(({ key }) => key === file.map);
  if (id === POET && (file.after !== 4 || file.map !== 'arretium-open' || !features.includes('theatre')))
    say('id', 'The poet needs the theatre at Arretium after episode 4.');
  if (features.includes('beer') && map?.key !== BREWER.map)
    say('features', 'The brewer lives at Comum. Choose comum.');
  if (features.includes('gold') && !(map && GOLD_BANKS[map.key]))
    say('features', 'Gold sand needs a stream with gold. Choose comum.');
  if (features.includes('flood')) {
    if (map?.key !== 'river-mouth') say('features', 'The two rises need the river mouth at Pisae.');
    if (((from % 12) + 12) % 12 !== 2) say('starts', 'The river story begins in March.');
    if (months <= HIGH_WATER.second + FLOOD.goes)
      say('ends', 'Leave time after the second November for the count.');
  }
  // The reader of saved performances uses the same calendar as free play.
  if (features.includes('theatre') && ((from % 12) + 12) % 12 !== FREE_PLAY_START.month - 1)
    say('starts', 'A town with a theatre begins in March.');
  let cartTo: number | undefined;
  if (file['cart to'] !== undefined && map) {
    const [, x, y] = /^(\d+)\s*,\s*(\d+)$/.exec(plain(file['cart to'])) ?? [];
    if (Number(x) < map.size && Number(y) < map.size) cartTo = Number(y) * map.size + Number(x);
    else say('cart to', 'Give a street on this map, for example "24,33".');
  }
  const def: ScenarioDef = {
    id,
    name: text(file.name, 'name', 6),
    line: saga ? saga.line : text(file.line, 'line', 14),
    minutes: saga ? saga.minutes : [Number(least), Number(most)],
    map: episode?.town === 'home' ? FREE_MAPS[0].key : text(file.map, 'map'),
    mode: 'freePlay',
    ...(file.after !== undefined && { after: count(file.after, 'after', 1) }),
    start: {
      month: (((from % 12) + 12) % 12) + 1,
      year: Math.floor(from / 12),
      coins: episode?.town === 'home' ? (episode.coins ?? 0) : count(file.coins, 'coins'),
      grainLoads: 0,
      dry: false,
    },
    months,
    stock: episode?.def.stockAside ? {} : stock(file.stock, 'stock'),
    ...(features.length && { features }),
    ...(cartTo !== undefined && { cartTo }),
    cards,
    town,
    people,
    loan: loan(),
    partners: partners(),
    ...(file['may sell'] !== undefined && { exports: count(file['may sell'], 'may sell', 1) }),
    ...(file.pays !== undefined && { pays: stock(file.pays, 'pays') }),
    ...(file.fire !== undefined && { fire: false }),
    goals,
    ...(file.counts !== undefined && { countsLast: true }),
    ...(earlyCount && { earlyCount }),
    guide: listAt(file.guide, 'guide').map(guide),
    moments: moments.map(moment),
    won: {
      title: text(won.title, 'won, title', 6),
      say: text(won.say, 'won, say', MOST_WORDS.line),
      you: listAt(won.you, 'won, you').map((one, i) => {
        const at = `won, you, number ${i + 1}`;
        const now = fieldsAt(one, at, ['when', 'say']);
        return { when: when(now.when, `${at}, when`), say: text(now.say, `${at}, say`, MOST_WORDS.line) };
      }),
      thanks: { who: text(thanks.who, 'won, thanks, who'), ...thanksLine() },
    },
    lost: { title: text(lost.title, 'lost, title', 6), say: text(lost.say, 'lost, say', MOST_WORDS.line) },
    ...(episode && { episode: episode.def }),
  };
  if (!FREE_MAPS.some(({ key }) => key === def.map))
    say(
      'map',
      `"${def.map}" is not a free play map. Choose one of these maps to save the town: ${listed(FREE_MAPS.map(({ key }) => key))}.`,
    );
  if (months < 6) say('ends', 'A scenario needs at least six months.');
  for (const { id: name, when: at } of def.moments)
    if ((at.from ?? 0) + (at.after?.months ?? 0) >= months)
      say(`moments, ${name}`, 'This date is after the end, so nobody ever sees it.');
  for (const { id: name, when: at, does, choices } of def.moments) {
    const ends = Math.min(...[does, ...choices.map((one) => one.does)].map((one) => one.ends ?? Infinity));
    // Each letter can wait: for a condition, or for four months behind another one.
    if (ends !== Infinity && !((at.until ?? Infinity) < ends))
      say(
        `moments, ${name}, when`,
        'A letter that makes the last day earlier needs an "until" before that day. Another letter can hold it up for four months.',
      );
  }
  return {
    def: problems.length || notYet.length ? null : def,
    draft: def,
    problems,
    notYet: [...new Set(notYet)],
  };
}

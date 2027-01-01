// Reads the plain file of a scenario. A person who is no programmer writes it, so each mistake is said in plain words,
// with the place where it stands, and all of them at once. See docs/guide/write-a-story.md.

import type { Good, Partner, PlaceName, Stock, ToolName } from '../../sim/types';
import { BREWER } from '../beer';
import { BUILDINGS } from '../buildings';
import { POET, POET_NAMES } from '../episodes/five';
import { RIVER_GATES } from '../episodes/four';
import { GOLD_BANKS } from '../gold';
import { GOODS } from '../goods';
import { HIGH_WATER } from '../highWater';
import { FREE_MAPS } from '../maps';
import { FREE_PLAY_START } from '../modes';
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
import { FEATURES } from './form';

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
] as const;
const PLACES: PlaceName[] = ['gate', 'family', 'clay', 'wood', 'ford', 'fields', 'spring', 'placeA'];
/** Words for one line of the wall or a letter. */
const MOST_WORDS = { line: 45, letter: 55, button: 5, result: 30 };

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const listed = (names: readonly string[]) => names.join(', ');

/** "March 27 BCE" as months, to count with. Undefined if it is no date. */
export function monthOf(text: unknown): number | undefined {
  const [, name, year, era] = /^\s*([A-Za-z]+)\s+(\d+)\s*(BCE|CE)\s*$/.exec(String(text)) ?? [];
  const month = MONTH_NAMES.findIndex((one) => one.toLowerCase() === name?.toLowerCase());
  if (month < 0 || !Number(year)) return undefined;
  // There is no year 0, and the calendar of the game counts 1 BCE as -1 and never goes further.
  return era === 'BCE' ? -Number(year) * 12 + month : undefined;
}

export interface ScenarioFile {
  def: ScenarioDef | null;
  /** What could be read, also when something is wrong. */
  draft: ScenarioDef;
  problems: string[];
}
export function readScenario(raw: unknown): ScenarioFile {
  const problems: string[] = [];
  const say = (at: string, what: string) => problems.push(`${at}: ${what}`);

  // ---------- small readers ----------
  const fieldsAt = (value: unknown, at: string, known: string[]): Fields => {
    if (value === undefined || value === null) return {};
    if (!isFields(value)) {
      say(at, 'Here belongs a block with names, for example "coins: 500".');
      return {};
    }
    for (const key of Object.keys(value))
      if (!known.includes(key)) say(at, `I do not know "${key}". Here I know: ${listed(known)}.`);
    return value;
  };
  const text = (value: unknown, at: string, mostWords = 0): string => {
    if (typeof value !== 'string' || !value.trim()) {
      say(at, 'There is no text here.');
      return '';
    }
    const words = value.trim().split(/\s+/).length;
    if (mostWords && words > mostWords) say(at, `This has ${words} words. The most is ${mostWords}.`);
    return value.trim().replace(/\s*\n\s*/g, ' ');
  };
  const count = (value: unknown, at: string, least = 0): number => {
    if (typeof value === 'number' && Number.isInteger(value) && value >= least) return value;
    say(at, `"${value}" is no whole number${least > Number.MIN_SAFE_INTEGER ? ` from ${least} on` : ''}.`);
    return Math.max(1, least);
  };
  const anyNumber = (value: unknown, at: string) => count(value, at, Number.MIN_SAFE_INTEGER);
  const listAt = (value: unknown, at: string): unknown[] => {
    if (value === undefined || value === null) return [];
    if (Array.isArray(value)) return value;
    say(at, 'Here belongs a list. Begin each line of it with "- ".');
    return [];
  };
  const oneOf = <T extends string>(value: unknown, at: string, names: readonly T[]): T => {
    if (names.includes(value as T)) return value as T;
    say(at, `"${value}" is not known. Choose from: ${listed(names)}.`);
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
  ]);

  // ---------- dates and conditions ----------
  const start = monthOf(file.starts);
  if (start === undefined) say('starts', `"${file.starts}" is no date. Write it like "March 27 BCE".`);
  const since = (value: unknown, at: string): number => {
    const month = monthOf(value);
    if (month === undefined) say(at, `"${value}" is no date. Write it like "November 24 BCE".`);
    else if (start !== undefined && month < start) say(at, `${value} is before the scenario starts.`);
    return (month ?? 0) - (start ?? 0);
  };
  const months = since(file.ends, 'ends');
  const people = readPeople();
  const moments = listAt(file.moments, 'moments');
  const momentIds = moments.map((one) => String(isFields(one) ? one.id : ''));
  const answers = moments.flatMap((one, i) =>
    isFields(one) && Array.isArray(one.answers)
      ? one.answers.map((answer) => `${momentIds[i]}/${isFields(answer) ? answer.id : ''}`)
      : [],
  );

  const features = listAt(file.features, 'features').map((item) => oneOf(item, 'features', FEATURES));
  const measures = (value: unknown, at: string) =>
    Object.fromEntries(
      Object.entries(fieldsAt(value, at, Object.keys(MEASURE_NAMES))).map(([name, n]) => {
        const key = MEASURE_NAMES[name];
        if (Object.hasOwn(POET_NAMES, name) && file.id !== POET) say(at, 'Only the poet keeps this count.');
        if ((key === 'cartRoad' || key === 'islandHomes') && file['cart to'] === undefined)
          say(at, 'A cart road needs a destination. Give a street under "cart to".');
        if (Object.hasOwn(SUPPER_COUNTS, name) && !features.includes('beer'))
          say(at, 'Add beer to features.');
        if (
          ['dryGrain', 'dryGranaries', 'lowDoors', 'handsShort', 'floodsPast'].includes(key) &&
          !features.includes('flood')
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
      if (!answers.includes(String(one)))
        say(at, `No letter has the answer "${one}". There are: ${listed(answers) || 'none'}.`);
      return String(one);
    });
  function when(value: unknown, at: string): When {
    const known = ['river', 'date', 'until', 'at least', 'at most', 'after', 'chosen', 'not chosen'];
    const now = fieldsAt(value, at, known);
    const [, moment, n] = /^(.+?)\s*\+\s*(\d+)\s*months?$/.exec(String(now.after ?? '')) ?? [];
    if (now.after !== undefined && !moment)
      say(`${at}, after`, `Write it like "offer + 3 months", and not "${now.after}".`);
    else if (moment && !momentIds.includes(moment))
      say(`${at}, after`, `There is no moment "${moment}". There are: ${listed(momentIds)}.`);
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
    };
  }
  function does(value: unknown, at: string): Does {
    const now = fieldsAt(value, at, ['coins', 'loan', 'food', 'families', 'street', 'ends', 'lender']);
    if (now.street !== undefined && now.street !== 'free') say(`${at}, street`, 'Only "free" is possible.');
    if (now.street !== undefined && !isFields(file.loan))
      say(`${at}, street`, 'There is no loan, so nobody holds a street.');
    if (now.loan !== undefined && !isFields(file.loan)) say(`${at}, loan`, 'There is no loan in this file.');
    return {
      ...(now.coins !== undefined && { coins: anyNumber(now.coins, `${at}, coins`) }),
      ...(now.loan !== undefined && { debt: anyNumber(now.loan, `${at}, loan`) }),
      ...(now.food !== undefined && { food: anyNumber(now.food, `${at}, food`) }),
      ...(now.families !== undefined && { families: count(now.families, `${at}, families`, 1) }),
      ...(now.street !== undefined && { freesStreet: true }),
      ...(now.lender !== undefined && { lender: oneOf(now.lender, `${at}, lender`, Object.keys(people)) }),
      ...(now.ends !== undefined && { ends: since(now.ends, `${at}, ends`) }),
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
  function loan(): LoanDef | undefined {
    if (file.loan === undefined) return undefined;
    const now = fieldsAt(file.loan, 'loan', [
      ...['from', 'coins', 'part', 'street', 'street costs', 'street back at'],
    ]);
    const from = oneOf(now.from, 'loan, from', Object.keys(people));
    const [, ...corners] =
      /^\s*(\d+)\s*,\s*(\d+)\s+to\s+(\d+)\s*,\s*(\d+)\s*$/.exec(String(now.street ?? '')) ?? [];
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
    ]);
    text(now.id, `${at}, id`);
    if (momentIds.indexOf(id) !== i) say(at, `"${id}" is there twice. Each moment needs its own id.`);
    if (!isFields(now.when)) say(`${at}, when`, 'When does this happen? Give a date or a condition.');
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
    const [, n] = /^(\d+)\s*months?$/.exec(String(now['again after'] ?? '')) ?? [];
    if (now['again after'] !== undefined && !n) say(`${at}, again after`, 'Write it like "12 months".');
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
    if (choices.length && !choices.some(({ does }) => (does.coins ?? 0) >= 0 && (does.food ?? 0) >= 0))
      say(
        `${at}, answers`,
        'Give the player one answer that costs neither coins nor food. Otherwise the clock can stop here.',
      );
    return {
      id,
      when: when(now.when, `${at}, when`),
      says: text(now.says, `${at}, says`, isLetter ? MOST_WORDS.letter : MOST_WORDS.line),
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
    };
  }
  function partners(): ScenarioDef['partners'] {
    if (file.partners === undefined) return undefined;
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

  // ---------- all together ----------
  const won = fieldsAt(file.won, 'won', ['title', 'say', 'you', 'thanks']);
  const lost = fieldsAt(file.lost, 'lost', ['title', 'say']);
  const thanks = fieldsAt(won.thanks, 'won, thanks', ['who', 'line']);
  const cards = listAt(file.cards, 'cards').map((card, i) => text(card, `cards, number ${i + 1}`, 40));
  if (!cards.length)
    say('cards', 'Begin with one to three cards: who am I, what happens, what do I do first.');
  const goals = listAt(file.goals, 'goals').map(goal);
  checkNames(goals, (n) => `goals, number ${n}, id`);
  if (!goals.some(({ main }) => main))
    say('goals', 'One goal needs "main: true". Without it nobody can win.');
  const id = text(file.id, 'id');
  if (!/^[a-z][a-z0-9-]*$/.test(id))
    say('id', 'Use only small letters, numbers and "-", for example "dry-year".');
  const [, least, most] = /^(\d+)\s*to\s*(\d+)$/.exec(String(file.minutes)) ?? [];
  if (!most) say('minutes', 'Write it like "50 to 70".');
  // Some readers of such files make "false" of "no", and others keep the word.
  if (file.fire !== undefined && file.fire !== false && file.fire !== 'no')
    say('fire', 'Only "no" is possible. Without this line a town can burn after its first two years.');
  if (file.counts !== undefined && file.counts !== 'on the last day')
    say('counts', 'Only "on the last day" is possible. Without this line the last goal ends the game.');
  const earlyCount =
    file['early count'] === undefined ? undefined : count(file['early count'], 'early count', 2);
  if (earlyCount && (!file.counts || file.after !== undefined || earlyCount >= months))
    say('early count', 'Allow time before a fixed last day. Use "counts: on the last day" without "after".');
  const town = listAt(file.town, 'town').map(String);
  const from = start ?? 0;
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
    const [, x, y] = /^(\d+)\s*,\s*(\d+)$/.exec(String(file['cart to'])) ?? [];
    if (Number(x) < map.size && Number(y) < map.size) cartTo = Number(y) * map.size + Number(x);
    else say('cart to', 'Give a street on this map, for example "24,33".');
  }
  const def: ScenarioDef = {
    id,
    name: text(file.name, 'name', 6),
    line: text(file.line, 'line', 14),
    minutes: [Number(least), Number(most)],
    map: text(file.map, 'map'),
    mode: 'freePlay',
    ...(file.after !== undefined && { after: count(file.after, 'after', 1) }),
    start: {
      month: (((from % 12) + 12) % 12) + 1,
      year: Math.floor(from / 12),
      coins: count(file.coins, 'coins'),
      grainLoads: 0,
      dry: false,
    },
    months,
    stock: stock(file.stock, 'stock'),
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
      thanks: { who: text(thanks.who, 'won, thanks, who'), line: text(thanks.line, 'won, thanks, line', 30) },
    },
    lost: { title: text(lost.title, 'lost, title', 6), say: text(lost.say, 'lost, say', MOST_WORDS.line) },
  };
  if (!FREE_MAPS.some(({ key }) => key === def.map))
    say(
      'map',
      `"${def.map}" is not a free play map. Choose one of these maps to save the town: ${listed(FREE_MAPS.map(({ key }) => key))}.`,
    );
  if (months < 6) say('ends', 'A scenario needs at least six months.');
  for (const { id: name, when: at } of def.moments)
    if ((at.from ?? 0) >= months)
      say(`moments, ${name}`, 'This date is after the end, so nobody ever sees it.');
  for (const { id: name, when: at, does, choices } of def.moments) {
    const ends = Math.min(...[does, ...choices.map((one) => one.does)].map((one) => one.ends ?? Infinity));
    // One with only a date comes on that day. All others wait for something, and nobody knows how long.
    const waits = at.river || at.least || at.most || at.after || at.chosen || at.notChosen;
    const latest = at.until ?? (waits ? Infinity : (at.from ?? 0));
    if (ends !== Infinity && latest >= ends)
      say(
        `moments, ${name}, when`,
        'This letter can come after the last day that it names. Give it an "until" before that day.',
      );
  }
  return { def: problems.length ? null : def, draft: def, problems };
}

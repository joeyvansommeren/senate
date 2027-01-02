// Read a subject without playing. Try "bun tools/voice.ts temple", "person:cart" "--list" or "--all".

import { PIECES, type PieceKind } from '../src/data/beauty';
import { aqueductStages, MARKET_HALL } from '../src/data/bigTown';
import { COUNCIL_MEMBERS, COUNCIL_WANTS } from '../src/data/council';
import { HOME_EPISODES } from '../src/data/episodes';
import { FAVOUR_IDS } from '../src/data/favours';
import { GOD_IDS } from '../src/data/gods';
import { LEVELS, type Level } from '../src/data/levels';
import { ARRETIUM } from '../src/data/maps';
import { RANKS } from '../src/data/rank';
import { BOOKS } from '../src/data/scenarios';
import type { MomentDef } from '../src/data/scenarios/form';
import * as words from '../src/data/text';
import {
  ANNAL_WORDS,
  BEAM_NAMES,
  BIG_QUESTIONS,
  BUILDING_NAMES,
  CROSSING_CARD,
  CROSSING_NAMES,
  countLine,
  DEBT_TAKEN,
  END_NUMBERS,
  EVENT_LINES,
  FREE_LINES,
  FREE_STEP_WORDS,
  FREE_TITLE,
  GOAL_WORDS,
  HILL_GUIDE,
  LENS_NAMES,
  LEVEL_LINES,
  LEVEL_NAMES,
  type LineNumbers,
  levelDescription,
  MAP_WORDS,
  NO_RANK,
  PIECE_NAMES,
  PIECE_WORDS,
  RANK_CARDS,
  RANK_PAGE,
  ROME_LINES,
  RUIN_WORDS,
  STAGES,
  STEP_WORDS,
  VOICES,
  type Voice,
  WORK,
} from '../src/data/text';
import {
  BUILDING_CARDS,
  type CardText,
  CROSSING_CARDS,
  GATE_CARDS,
  PEOPLE_CARDS,
  PIECE_CARDS,
  SCENARIO_GATES,
  THING_CARDS,
  WEATHER_CARDS,
} from '../src/data/text/cards';
import { FAVOUR_LINES, FAVOUR_WORDS } from '../src/data/text/favours';
import { NORTH_CARDS } from '../src/data/text/northCards';
import * as panels from '../src/data/text/ui';
import { OWN_REASONS, REASONS } from '../src/data/townOrder';
import { FIELD_PARTNERS } from '../src/data/trade';
import { SECOND_CHANNEL, WORKS } from '../src/data/works';
import type { Favour, FavourId, Good, Job, Partner } from '../src/sim/types';

// The work comes from speech.ts. A resident tells us about home and the town as well.
export const JOB_TOPICS: Record<Job | 'porter', Voice[]> = {
  farmer: ['toRow', 'fromRow'],
  round: [
    'sellsBread',
    'sellsGrain',
    'sellsOther',
    'sellsJars',
    'sellsPottery',
    'sellsCloth',
    'repairs',
    'watches',
    'cameInTime',
  ],
  cart: ['cartEmpty', 'cartFull'],
  porter: ['porterEmpty', 'porterFull'],
  mover: ['arrives', 'leavesTown'],
  merchant: ['merchantComes', 'merchantBrings', 'merchantLeaves'],
  barge: ['barge', 'ownShip'],
  hand: ['toField', 'fromField'],
  herder: ['sheep', 'shearing', 'pigs', 'pigsInWinter'],
  woodman: ['toTree', 'fromTree'],
  ox: ['oxToRock', 'oxWithBlock'],
  boat: ['boatOut', 'boatFull', 'boatEmpty'],
  stranger: ['godStranger'],
  master: ['mastersCome', 'mastersLeave'],
  pedlar: ['pedlar'],
  resident: [
    'toWater',
    'withJar',
    'toShrine',
    'toBaths',
    'hungry',
    'water',
    'food',
    'bread',
    'fountain',
    'shrine',
    'goods',
    'repair',
    'baths',
    'watch',
    'quiet',
    'air',
    'variety',
    'mourns',
    'raidTold',
    'bandOut',
    'afterRaid',
    'seaTold',
    'shipsOut',
    'afterSea',
    ...GOD_IDS,
    'fine',
    'thirdFood',
    'newCloth',
    'moreWater',
    'handsome',
    'pleasant',
    'cloth',
    'full',
    'content',
    'best',
    'stranger',
    'spring',
    'summer',
    'autumn',
    'winter',
    'harvest',
    'dry',
    'drySpring',
    'snow',
    'stormNear',
    'storm',
    'riverRises',
    'riverHigh',
    'riverMud',
    'mixedLoaf',
    'beer',
    'feast',
    'races',
    'peace',
    'ship',
    'grave',
    'evening',
    'books',
    'square',
    'guestsHere',
    'neighbour',
    'river',
    'smallTown',
    'coinShort',
    'heavyTax',
    'thinSilver',
    'coinHalves',
    'brownWater',
    'coinNew',
    'largeTown',
    'district',
    'temple',
    'paved',
    'smellsSmoke',
    'lostRoof',
    'sawTents',
    'showBefore',
    'showGlad',
    'showHungry',
    'showUnpaid',
    'showAfter',
    'builtAgain',
    'snake',
    'boatman',
    'wolf',
  ],
};

const stages = {
  conduit: [...WORKS.conduit, SECOND_CHANNEL],
  temple: WORKS.temple,
  aqueduct: aqueductStages(1),
  marketHall: MARKET_HALL,
};

function stageText(key: string) {
  const work = Object.entries(stages).find(([kind]) => kind === key)?.[1];
  if (!work) return [];
  const lines = work.map(({ id }) => `${STAGES[id].name} · ${STAGES[id].gives}`);
  if (key === 'temple')
    lines.push(
      WORK.beam,
      ...Object.entries(BEAM_NAMES).map(
        ([id, { label, line }]) => `${label} · ${WORK.painted[id]} · ${line}`,
      ),
    );
  for (const [id, question] of Object.entries(BIG_QUESTIONS))
    if (work.some((stage) => stage.id === id)) {
      lines.push(question.ask);
      for (const { name, gives } of Object.values(question.answers)) lines.push(`${name} · ${gives}`);
    }
  return ['\nStages', ...lines];
}

function cardText(card: CardText, topics: Voice[] = []) {
  const lines = [card.about];
  if (card.truth) lines.push(`History · ${card.truth}`);
  if (card.who) lines.push(`\n${card.who}`);
  for (const [moment, words] of Object.entries(card.says)) lines.push(`\n${moment}`, ...words);
  for (const topic of topics) lines.push(`\n${topic}`, ...VOICES[topic]);
  return lines;
}

function piecePanel(kind: PieceKind) {
  const { kept, dry, untended, keeper, help } = PIECE_WORDS;
  switch (PIECES[kind].family) {
    case 'garden':
      return [kept, untended, help.hands];
    case 'water':
      return [kept, dry, help.far, help.tower, help.water];
    case 'sacred':
      return [kept, keeper, help.keeper];
    default:
      return [kept];
  }
}

function letterText(moment: MomentDef) {
  const lines = moment.cases?.map(({ say }) => say) ?? [moment.says];
  if (moment.carried) lines.push(moment.carried.temple, moment.carried.counted, moment.carried.says);
  for (const choice of moment.choices) {
    lines.push(`  ${choice.button}`);
    if (choice.tells) lines.push(choice.tells);
  }
  return lines;
}

const example: LineNumbers = {
  year: 1,
  people: 150,
  food: 3,
  roof: false,
  orderLeft: 40,
  orderSent: 120,
  beam: 'you',
};

/** Group related labels with their sentences. The examples below supply numbers to the changing lines. */
function labels(part: unknown): string[] {
  if (typeof part === 'string') return part ? [part] : [];
  if (part && typeof part === 'object') return Object.values(part).flatMap(labels);
  return [];
}

function councilLines() {
  const lines = new Set<string>();
  for (const member of COUNCIL_MEMBERS) {
    const person = words.COUNCIL_NAMES[member];
    const memory = words.COUNCIL_MEMORY[member];
    lines.add(`\n${person.name} ${person.who}`);
    lines.add(memory.done).add(memory.refused).add(memory.passed('{other}'));
    for (const work of COUNCIL_WANTS[member])
      for (const stage of work === 'temple' ? WORKS.temple.keys() : [undefined])
        for (let nth = 0; nth < 3; nth++) {
          const ask = { member, work, stage, nth, place: 1 };
          lines.add(words.COUNCIL_WORDS.asks(ask));
          lines.add(words.councilAsk(ask)).add(words.COUNCIL_NOTICES.done(ask));
        }
  }
  return [...lines, ...labels(words.COUNCIL_WORDS)];
}

function orderLines() {
  const lines = new Set(labels(words.TOWN_ORDER));
  // Who comes to an inn or a port asks for no order.
  for (const partner of (Object.keys(FIELD_PARTNERS) as Partner[]).filter(
    (one) => !FIELD_PARTNERS[one].guest,
  ))
    for (const good of Object.keys(FIELD_PARTNERS[partner].buys) as Good[])
      for (const need of [...(OWN_REASONS[partner] ?? []), ...(REASONS[good] ?? [])])
        for (const [id, line] of Object.entries(words.ORDER_LINES)) {
          for (const sent of id === 'late' ? [0, 40] : [40]) {
            const text = line({ partner, good, need, units: 80, sent, due: 12, state: 'taken' });
            lines.add(words.orderNotice(`order-${id}-1`, text));
          }
        }
  return [
    ...lines,
    `4 loads ${words.TOWN_ORDER.offer('fish', 141)}`,
    `3 loads ${words.TOWN_ORDER.less(96, 2)}`,
    words.TOWN_ORDER.fish,
    words.TOWN_ORDER.thanks({ partner: 'cortona', good: 'fish' }, 3),
    words.TOWN_ORDER.tooSlow(2, 4),
  ];
}

function favourLines(id: FavourId) {
  const favour: Favour = { id, state: 'asked', asked: 40, due: 57, wants: 8 };
  const { name, who, short, says, what, costs, so, honour } = FAVOUR_WORDS[id];
  const { asked, begins, done, missed } = FAVOUR_LINES[id];
  return [
    `${name} ${who} ${says}`,
    ...[short, what(favour, 6), costs, so(3, favour), honour, asked(favour, 6)],
    ...[begins ?? '', done, missed].filter(Boolean),
  ];
}

function subjects() {
  const entries: { key: string; name: string; lines: string[] }[] = [];
  const add = (key: string, name: string, lines: string[]) =>
    entries.push({ key, name, lines: lines.map((line) => words.WALL_WORDS[line] ?? line) });
  add(
    'panels',
    'Panels',
    Object.entries(panels).flatMap(([name, group]) => {
      const lines = labels(group);
      return lines.length ? [`\n${name}`, ...lines] : [];
    }),
  );
  add('council', 'Council', councilLines());
  add('orders', 'Orders', orderLines());
  add('warnings', 'Warnings', [
    ...labels([
      words.TRADE_WAITS,
      words.FIRE_WORDS,
      words.FIRE_NEWS,
      words.RUIN,
      words.LAND,
      words.FREE_RUIN_WORDS,
    ]),
    words.FIRE_NEWS.smell(3, true),
    words.FIRE_NEWS.ruin(4, 20, { coins: 30, wood: 1 }),
    words.FIRE_NEWS.afterJump(words.FIRE_NEWS.ruin(20, 6, { coins: 30, wood: 1 })),
    words.TRADE_WAITS.over(2),
    words.TRADE_WAITS.exports(12),
  ]);
  add('annals', 'Annals', labels(words.ANNAL_WORDS));
  for (const [id, card] of Object.entries(BUILDING_CARDS))
    add(`building:${id}`, BUILDING_NAMES[id as keyof typeof BUILDING_NAMES], [
      ...cardText(card),
      ...stageText(id),
    ]);
  for (const [id, card] of Object.entries(PIECE_CARDS)) {
    const kind = id as PieceKind;
    add(`piece:${id}`, PIECE_NAMES[kind], [...cardText(card), '\nPanel', ...piecePanel(kind)]);
  }
  for (const [id, card] of Object.entries(CROSSING_CARDS)) {
    const kind = id as keyof typeof CROSSING_NAMES;
    add(`crossing:${id}`, CROSSING_NAMES[kind], [...cardText(card), CROSSING_CARD.passes[kind]]);
  }
  for (const [id, card] of Object.entries({ ...THING_CARDS, ...NORTH_CARDS }))
    add(`thing:${id}`, id, cardText(card));
  for (const [id, card] of Object.entries(WEATHER_CARDS)) add(`weather:${id}`, card.name, cardText(card));
  for (const [id, card] of Object.entries(PEOPLE_CARDS))
    add(`person:${id}`, id, cardText(card, JOB_TOPICS[id as Job | 'porter']));
  for (const [id, lines] of Object.entries(VOICES)) add(`topic:${id}`, id, [...lines]);
  add(
    `map:${ARRETIUM.key}`,
    ARRETIUM.name,
    HOME_EPISODES.filter((play) => play.map === ARRETIUM.key).flatMap((play) => [play.name, ...play.cards]),
  );
  for (const [id, words] of Object.entries(MAP_WORDS)) {
    const gate = GATE_CARDS[id];
    add(`map:${id}`, words.name, [
      words.offers,
      words.card,
      words.choice,
      ...(id === 'faesulae' ? Object.values(HILL_GUIDE) : []),
      ...(gate ? cardText(gate) : []),
    ]);
  }
  add('rank:fundus', NO_RANK.roman, [NO_RANK.plain, FREE_STEP_WORDS.street.say]);
  for (const step of RANKS) {
    const rank = RANK_CARDS[step.id];
    add(`rank:${step.id}`, rank.roman, [
      rank.plain,
      RANK_PAGE.asks(step),
      rank.say('{town}'),
      rank.thanks.who,
      rank.thanks.line,
      ANNAL_WORDS[step.id],
    ]);
  }
  for (const level of Object.keys(LEVELS) as Level[])
    add(`level:${level}`, LEVEL_NAMES[level], [levelDescription(level), LEVEL_LINES[level]]);
  for (const id of FAVOUR_IDS) add(`favour:${id}`, FAVOUR_WORDS[id].short, favourLines(id));
  add('plans', 'Plans', Object.values(LENS_NAMES));
  add(
    'rome',
    'Rome',
    Object.entries(ROME_LINES).map(([year, line]) => `${-Number(year)} BCE · ${line}`),
  );
  add('free', FREE_TITLE.name, [
    ...Object.values(FREE_STEP_WORDS).flatMap((step) =>
      step === FREE_STEP_WORDS.land
        ? [step.say, ...Object.values(MAP_WORDS).map((map) => map.choice), FREE_STEP_WORDS.land.again]
        : Object.values(step),
    ),
    '\nNotices with example numbers',
    ...Object.values(FREE_LINES).map((line) =>
      typeof line === 'string'
        ? line
        : line({
            food: 2,
            coins: 3,
            exports: 10,
            hasRock: true,
            sellsStone: false,
            refusal: 'The store refuses clay',
            family: 'Vibii',
            idle: { until: 'March', crop: 'Beans', months: 4 },
          }),
    ),
  ]);
  for (const play of BOOKS) {
    const invitation = words.SCENARIO_INVITATIONS[play.id];
    const gate = SCENARIO_GATES[play.id];
    const lines = [
      invitation?.line ?? play.line,
      ...(invitation ? [invitation.paragraph] : []),
      ...play.cards,
      ...(gate ? ['\nAt the gate', ...cardText(gate)] : []),
      ...Object.values(play.people).map(({ name, who }) => `${name} · ${who}`),
      '\nGoals',
      ...play.goals.map((goal) => goal.text),
      '\nGuide',
    ];
    for (const step of play.guide) lines.push(step.say, step.task);
    for (const moment of play.moments) {
      const by = moment.from ? play.people[moment.from].name : 'Sign writer';
      lines.push(`\n${moment.id} · ${by}`, ...letterText(moment));
    }
    const { won, lost } = play;
    lines.push(
      `\n${won.title}`,
      won.say,
      ...won.you.map((branch) => branch.say),
      won.thanks.who,
      won.thanks.line,
      `\n${lost.title}`,
      play.id === 'the-mark' ? words.markCount(lost.say) : lost.say,
    );
    add(`scenario:${play.id}`, play.name, lines);
    for (const [id, person] of Object.entries(play.people))
      add(`letters:${id}`, person.name, [
        person.who,
        ...play.moments.filter((moment) => moment.from === id).flatMap(letterText),
        ...(won.thanks.who.split(',')[0] === person.name ? [won.thanks.line] : []),
      ]);
  }
  for (const play of HOME_EPISODES) {
    const { after, end } = play.words;
    const lines = [
      ...labels(words.EPISODE_INVITATIONS[play.number]),
      ...play.cards,
      '\nGoals',
      ...play.goals.map((goal) => GOAL_WORDS[goal.id]),
      '\nGuide',
    ];
    for (const step of play.steps) lines.push(...Object.values(STEP_WORDS[step.id]));
    lines.push('\nNotices with example numbers');
    for (const { id } of play.events) {
      const line = EVENT_LINES[id];
      if (typeof line === 'string') lines.push(line);
      else
        lines.push(
          ...new Set([
            line(example),
            line({ ...example, year: 2, food: 0, beam: 'families' }),
            line({ ...example, beam: 'master' }),
          ]),
        );
    }
    if (play.counts)
      lines.push(DEBT_TAKEN, countLine(example), countLine({ ...example, year: 2, roof: true }));
    lines.push(
      `\n${end.title}`,
      end.say,
      ...end.you.map((branch) => branch.say),
      end.thanks.who,
      end.thanks.line,
      end.next,
      ...play.numbers.map(({ id }) => END_NUMBERS[id]),
      after.say,
      after.task,
      ...Object.values(RUIN_WORDS),
    );
    add(`episode:${play.number}`, play.name, lines);
  }
  return entries;
}

// A cart can be the thing or the driver. A bare name shows both. The prefix selects one.
export function readSubject(query: string) {
  const all = subjects();
  if (!query || query === '--list')
    return ['Use bun tools/voice.ts <subject>', ...all.map(({ key, name }) => `${key}  ${name}`)].join('\n');
  if (query === '--all') {
    // Letters and walker topics already appear beside their story or speaker.
    const book = all.filter(({ key }) => !key.startsWith('letters:') && !key.startsWith('topic:'));
    const seen = new Set(book.flatMap(({ lines }) => lines));
    // Include the remaining labels, hints and notices even when they have no subject of their own.
    for (const [name, group] of Object.entries(words)) {
      const lines = labels(group).filter((line) => !seen.has(line));
      if (lines.length) book.push({ key: name, name: 'Shared words', lines });
    }
    return book.map(({ key, name, lines }) => [`${name} (${key})`, ...lines].join('\n')).join('\n\n');
  }
  const matches = all.filter(({ key, name }) =>
    [key, key.split(':')[1], name].some((word) => word?.toLowerCase() === query.toLowerCase()),
  );
  return matches.map(({ key, name, lines }) => [`${name} (${key})`, ...lines].join('\n')).join('\n\n');
}

if (import.meta.main) {
  const query = process.argv.slice(2).join(' ').trim();
  const result = readSubject(query);
  if (result) console.log(result);
  else {
    console.error(`No subject named "${query}". Use bun tools/voice.ts --list.`);
    process.exitCode = 1;
  }
}

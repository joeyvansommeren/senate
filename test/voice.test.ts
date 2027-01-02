import { expect, expectTypeOf, test } from 'bun:test';
import { resolve } from 'node:path';
import {
  isArrowFunction,
  isFunctionDeclaration,
  isFunctionExpression,
  isIdentifier,
  isImportDeclaration,
  isNoSubstitutionTemplateLiteral,
  isPropertyAssignment,
  isStringLiteral,
  isTemplateExpression,
  type Node,
} from 'typescript/ast';
import { API } from 'typescript/async';
import { PIECES, type PieceKind } from '../src/data/beauty';
import { BUILDINGS, STAFF_GROUPS } from '../src/data/buildings';
import { buildingTicks, CROSSINGS, type CrossingKind } from '../src/data/crossings';
import { canBurn } from '../src/data/fire';
import { BRINGS } from '../src/data/making';
import { SAGAS } from '../src/data/sagas';
import type { Episode } from '../src/data/sagas/form';
import { BOOKS } from '../src/data/scenarios';
import * as words from '../src/data/text';
import {
  BUILDING_CARDS,
  type CardMoment,
  type CardText,
  type CardThing,
  CROSSING_CARDS,
  GATE_CARDS,
  PEOPLE_CARDS,
  PIECE_CARDS,
  SCENARIO_GATES,
  THING_CARDS,
  WEATHER_CARDS,
} from '../src/data/text/cards';
import { HOUSE_VOICES } from '../src/data/text/elite';
import { NORTH_CARDS } from '../src/data/text/northCards';
import { WALL_CARDS } from '../src/data/text/wallCards';
import { noticeWords } from '../src/sim/story/wall';
import type { Kind } from '../src/sim/types';
import { JOB_TOPICS, readSubject } from '../tools/voice';

test('the wall shows the current names without changing a saved sentence or a street remark', () => {
  expect(noticeWords(words.EVENT_LINES.channel)).toContain('Old conduit');
  expect(noticeWords(words.EVENT_LINES.wedding)).toContain('pottery');
  expect(noticeWords(words.DEED_LINES.sale.line)).toContain('pottery');
  expect(noticeWords(words.HINT_LINES.goods)).toContain('pottery');
  expect(noticeWords('Three plates for Olives.')).toBe('Three plates for Olives.');
});

// CardThing is a type, so the list needed at run time must agree with it in both directions.
const things = [
  'ditch',
  'intake',
  'fieldTrough',
  'vegetables',
  'drainedLand',
  'river',
  'lake',
  'ford',
  'falls',
  'mountain',
  'hill',
  'meadow',
  'clay',
  'rocks',
  'rockField',
  'ironOre',
  'pit',
  'oak',
  'pine',
  'cypress',
  'olive',
  'vineRow',
  'oliveTree',
  'reeds',
  'sea',
  'ground',
  'gate',
  'stone',
  'councilStone',
  'deer',
  'boar',
  'goat',
  'yardGoat',
  'hare',
  'heron',
  'duck',
  'dog',
  'sheep',
  'pig',
  'snake',
  'snakeKeeper',
  'snakeMason',
  'snakeMother',
  'snakeNeighbour',
  'snakeSkin',
  'harbourMan',
  'harbourWoman',
  'harbourKnot',
  'harbourLamp',
  'poet',
  'wolf',
  'wolfNeighbour',
  'wolfSmith',
  'wolfBowl',
  'brewer',
  'beerMule',
  'donkey',
  'ox',
  'boat',
  'barge',
  'cart',
  'beech',
  'northernOak',
  'alder',
  'willow',
  'hazel',
  'cow',
  'goose',
  'beaver',
] as const;

const cards: Record<string, Record<string, CardText>> = {
  building: BUILDING_CARDS,
  piece: PIECE_CARDS,
  crossing: CROSSING_CARDS,
  wall: WALL_CARDS,
  scenarioGate: SCENARIO_GATES,
  thing: { ...THING_CARDS, ...NORTH_CARDS },
  gate: GATE_CARDS,
  weather: WEATHER_CARDS,
  person: PEOPLE_CARDS,
};

test('a card for every subject and all the voices of each walker', () => {
  expectTypeOf<(typeof things)[number]>().toEqualTypeOf<CardThing>();
  expect(Object.keys(cards.thing).sort()).toEqual([...things].sort());
  expect(Object.keys(BUILDING_CARDS).sort()).toEqual(Object.keys(BUILDINGS).sort());
  expect(Object.keys(PIECE_CARDS).sort()).toEqual(Object.keys(PIECES).sort());
  expect(Object.keys(CROSSING_CARDS).sort()).toEqual(Object.keys(CROSSINGS).sort());
  expect(Object.keys(PEOPLE_CARDS).sort()).toEqual(Object.keys(JOB_TOPICS).sort());
  expect(Object.keys(words.VOICES).sort()).toEqual(Object.values(JOB_TOPICS).flat().sort());
});

function buildingMoments(kind: Kind) {
  const moments: CardMoment[] = ['works', 'hungry', 'rich'];
  if (kind !== 'plot') moments.push('waits', 'paused', 'cutOff');
  const staged = STAFF_GROUPS.works.includes(kind) || kind === 'marketHall';
  if (!['plot', 'family', 'conduit'].includes(kind)) moments.push('site');
  if (BUILDINGS[kind].jobs || staged) moments.push('nobody');
  if (BRINGS[kind] || ['granary', 'store', 'farm', 'quay', 'marketHall'].includes(kind)) moments.push('full');
  if (canBurn(kind)) moments.push('burns');
  return moments;
}

test('every subject has its seasons and each state that fits', () => {
  for (const [group, entries] of Object.entries(cards))
    for (const [id, card] of Object.entries(entries)) {
      const key = `${group}:${id}`;
      if (group === 'person') {
        expect(card.says, key).toEqual({});
        continue;
      }
      // Who came with a visit is there for a moment or a month, and not in every season.
      const isVisit =
        group === 'thing' && (/^(snake|harbour|wolf)/.test(id) || id === 'brewer' || id === 'beerMule');
      const briefWeather = group === 'weather' && (id === 'snow' || id === 'storm');
      const required: CardMoment[] =
        isVisit || briefWeather ? ['any'] : ['any', 'spring', 'summer', 'autumn', 'winter'];
      if (group === 'building') {
        required.push(...buildingMoments(id as Kind));
        expect(!!card.says.burns, key).toBe(canBurn(id as Kind));
      }
      if (group === 'piece') {
        const { family } = PIECES[id as PieceKind];
        if (family === 'garden' || family === 'sacred') required.push('works', 'nobody');
        if (family === 'water') required.push('works', 'waits');
      }
      if (group === 'wall') required.push('site', 'nobody', 'paused', 'cutOff');
      if (group === 'crossing') {
        required.push('works', 'waits', 'cutOff', 'paused');
        if (CROSSINGS[id as CrossingKind].hands) required.push('nobody');
        if (id === 'ferry') required.push('full');
        if (buildingTicks(id as CrossingKind, 1)) required.push('site');
      }
      if (group === 'thing') {
        if (['boat', 'barge', 'cart'].includes(id)) required.push('works', 'waits');
        if (id === 'cart' || id === 'barge') required.push('full');
        if (id === 'cart') required.push('cutOff');
        if (id === 'gate' || id === 'dog') required.push('rich', 'hungry');
        if (id === 'stone') required.push('rich');
      }
      expect(card.who?.trim(), key).toBeTruthy();
      for (const moment of required) expect(card.says[moment], `${key}.${moment}`).toBeArray();
      for (const [moment, lines] of Object.entries(card.says)) {
        expect(lines.length, `${key}.${moment}`).toBeGreaterThanOrEqual(moment === 'any' ? 6 : 3);
        if (moment !== 'any') expect(lines.length, `${key}.${moment}`).toBeLessThanOrEqual(6);
      }
    }
});

// One wall notice or instruction can serve in more than one mode. Only the same named prompt is shared.
function prompt(path: string) {
  return path
    .replace(/^FREE_STEP_WORDS\./, 'STEP_WORDS.')
    .replace(/^FREE_LINES\./, 'EVENT_LINES.')
    .replace(/^FREE_RUIN_WORDS\./, 'RUIN_WORDS.')
    .replace(/^(BIG|GOD)_STAGES\./, 'STAGES.')
    .replace(/^AFTER_WORDS\.2\.say$/, 'AFTER_WORDS.1.say')
    .replace(/^STEP_WORDS\.corner\.task$/, 'STEP_WORDS.decent.task')
    .replace(/^FIRE_WORDS\.empty$/, 'CONCLUSIONS.nobody');
}

// Shared labels can recur. They still have to follow the rules for words and punctuation.
function sentences(part: unknown, path: string, visit: (text: string, path: string) => void) {
  if (typeof part === 'string') {
    // The map supplies this task at run time. Its text is checked under MAP_WORDS.
    if (path === 'FREE_STEP_WORDS.land.task' && !part) return;
    if (/[.!?]\s*$/.test(part) || /\.(say|says|tells|line|task|cards\.\d+)$/.test(path)) visit(part, path);
    // The food gauge shows a single dash in place of a number.
    else if (!(path === 'BAR.noFood' && part === '–')) checkWords(part, path);
  }
  if (part && typeof part === 'object')
    for (const [id, value] of Object.entries(part)) sentences(value, path ? `${path}.${id}` : id, visit);
}

const never =
  /\b(okay|ok|boss|jobs?|minutes?|percent|guys|stress|coffee|tomato(?:es)?|potato(?:es)?|sugar|slaves?|xp|npcs?|buffs?|debuffs?|quests?|unlock|upgrades?|optimi[sz]e|resources?|gameplay|awesome|glorious|mighty|epic|behold|destiny|delve|seamless)\b/i;
// A hyphen inside a word is not a dash.
const dash = /[‒–—―]|--|(?:^|\s)-|-(?:\s|$)/;
// Keep only the original street calls. An extra shout in the same topic must still fail.
const calls = new Set([
  'VOICES.sellsBread.0',
  'VOICES.sellsGrain.0',
  'VOICES.sellsOther.0',
  'VOICES.sellsPottery.0',
  'VOICES.boatFull.0',
  'VOICES.fine.2',
  'VOICES.thirdFood.4',
  'VOICES.handsome.3',
  'VOICES.feast.3',
]);

function checkWords(text: string, path: string) {
  const where = `${path} · ${text}`;
  expect(text, where).not.toMatch(never);
  expect(text, where).not.toMatch(dash);
  if (calls.has(path)) expect(text.match(/!/g)?.length ?? 0, where).toBeLessThanOrEqual(1);
  else expect(text, where).not.toContain('!');
  if (path.startsWith('VOICES.') || path.includes(':')) expect(text, where).not.toMatch(/\bmoney\b/i);
}

test('brief, distinct lines across all cards, walkers, stories and letters', () => {
  const seen = new Map<string, string>();
  function line(text: string, path: string, limit?: number) {
    const where = `${path} · ${text}`;
    expect(text.trim(), where).not.toBe('');
    if (limit) expect(text.trim().split(/\s+/).length, where).toBeLessThanOrEqual(limit);
    checkWords(text, path);
    const plain = text
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[’‘]/g, "'")
      .replace(/[.!?]+$/, '');
    const other = seen.get(plain);
    if (other && prompt(other) !== prompt(path)) throw new Error(`${where} also occurs in ${other}`);
    seen.set(plain, path);
  }
  for (const [group, entries] of Object.entries(cards))
    for (const [id, card] of Object.entries(entries)) {
      const key = `${group}:${id}`;
      line(card.about, `${key}.about`, 30);
      if (card.truth !== undefined) line(card.truth, `${key}.truth`, 30);
      if (card.who) checkWords(card.who, `${key}.who`);
      for (const [moment, lines] of Object.entries(card.says))
        for (const [i, text] of lines.entries()) {
          expect(text, key).toMatch(/[.?]$/);
          line(text, `${key}.says.${moment}.${i}`, 14);
        }
    }
  // The people of a rich house speak in turn on one card.
  for (const { who, says } of HOUSE_VOICES)
    for (const [i, text] of says.entries()) line(text, `building:elite.${who}.${i}`, 14);
  for (const [topic, lines] of Object.entries(words.VOICES)) {
    expect(lines.length, topic).toBeGreaterThanOrEqual(6);
    for (const [i, text] of lines.entries()) {
      line(text, `VOICES.${topic}.${i}`, 12);
      if (text.includes('{place}')) {
        const spoken = text.replaceAll('{place}', words.BUILDING_NAMES.temple.toLowerCase());
        expect(spoken.split(/\s+/).length, spoken).toBeLessThanOrEqual(14);
      }
    }
  }
  for (const [name, table] of Object.entries(words)) {
    if (name === 'VOICES' || Object.values(cards).some((group) => group === table)) continue;
    const brief =
      /^(EVENT_LINES|FREE_LINES|END_WORDS|DEED_LINES|FREE_DEED_LINES|RANK_CARDS|ANNAL_WORDS|ROME_LINES|HINT_LINES|BEAM_NAMES|STEP_WORDS|FREE_STEP_WORDS)$/.test(
        name,
      );
    sentences(table, name, (text, path) => {
      const task = path.endsWith('.task') && path !== 'FREE_STEP_WORDS.eat.task';
      line(text, path, brief ? (task ? 12 : 25) : undefined);
    });
  }
  sentences(BOOKS, 'scenarios', line);
  // Its own line stands in every episode again, and the last case of a text is the text itself.
  const cases = <T>(list: T[] | undefined) => list?.slice(0, -1);
  const isOnOtherRoad = (one: Pick<Episode, 'id' | 'episode'>, says: string) =>
    SAGAS.flatMap(({ episodes }) => episodes).some(
      (road) =>
        road.episode.saga === one.episode.saga &&
        road.episode.number === one.episode.number &&
        road.id < one.id &&
        road.moments.some((moment) => moment.says === says),
    );
  const saga = ({ episodes, ...words }: (typeof SAGAS)[number]) => ({
    ...words,
    episodes: episodes.map(({ line: _, episode: { scar, cards, ...episode }, ...one }) => ({
      ...one,
      // Two roads to one place share some letters, and the player meets only one of them.
      moments: one.moments
        .filter(({ says }) => !isOnOtherRoad({ id: one.id, episode: { ...episode, scar, cards } }, says))
        .map((moment) => ({ ...moment, cases: cases(moment.cases) })),
      won: { ...one.won, thanks: { ...one.won.thanks, cases: cases(one.won.thanks.cases) } },
      episode: {
        ...episode,
        scar: { ...scar, cases: cases(scar?.cases) },
        cards: Object.values(cards).map(cases),
      },
    })),
  });
  sentences(SAGAS.map(saga), 'sagas', line);
  for (const [id, rank] of Object.entries(words.RANK_CARDS)) line(rank.say('{town}'), `rank.${id}`, 25);

  // The other notices need a town's numbers. The beam line already stands in BEAM_NAMES.
  for (const [id, say] of Object.entries(words.EVENT_LINES))
    if (typeof say === 'function' && id !== 'beam')
      for (const year of [1, 2])
        line(
          say({ year, people: 150, food: 4, roof: false, orderLeft: 20, orderSent: 120, beam: 'you' }),
          `EVENT_LINES.${id}`,
          25,
        );
  for (const [id, say] of Object.entries(words.FREE_LINES))
    if (typeof say === 'function')
      line(
        say({
          food: 2,
          refusal: 'The store refuses clay',
          coins: 3,
          exports: 10,
          hasRock: true,
          sellsStone: false,
          family: 'Vibii',
          idle: { until: 'March', crop: 'Beans', months: 4 },
        }),
        `FREE_LINES.${id}`,
        25,
      );
  for (const [id, say] of Object.entries(words.ORDER_LINES))
    line(
      say({ partner: 'pisae', good: 'pottery', units: 40, sent: 20, due: 12, state: 'taken', need: 'feast' }),
      `ORDER_LINES.${id}`,
    );
  line(words.FIRE_NEWS.smell(2, true), 'FIRE_NEWS.smell');
  line(words.FIRE_NEWS.ruin(4, 20, { coins: 30, wood: 1 }), 'FIRE_NEWS.ruin');
});

// The test above walks through tables, and a function in them is silent. So these are read from the files themselves.
test('a sentence that a function makes follows the same words and marks', async () => {
  await using api = new API();
  let count = 0;
  const wrong: string[] = [];
  for (const file of new Bun.Glob('src/data/{text,handbook}/**/*.ts').scanSync('.')) {
    await using parsed = await api.createSourceFile(resolve(file), await Bun.file(file).text());
    const look = (node: Node, inside: boolean) => {
      if (isImportDeclaration(node)) return;
      // What somebody types in the search of the handbook is no text of ours.
      if (isPropertyAssignment(node) && isIdentifier(node.name) && node.name.text === 'find') return;
      const isMade =
        inside || isArrowFunction(node) || isFunctionExpression(node) || isFunctionDeclaration(node);
      const text =
        isStringLiteral(node) || isNoSubstitutionTemplateLiteral(node)
          ? node.text
          : isTemplateExpression(node)
            ? node.head.text + node.templateSpans.map(({ literal }) => `0${literal.text}`).join('')
            : '';
      // One word alone is a key of a table or a part of a name.
      if (isMade && /[a-z] [a-z]/i.test(text)) {
        count++;
        const isLength = text.endsWith('minutes at normal speed');
        if ((never.test(text) && !isLength) || dash.test(text) || text.includes('!'))
          wrong.push(`${file}: ${text}`);
      }
      node.forEachChild((child) => look(child, isMade));
    };
    look(parsed.sourceFile, false);
  }
  expect(count).toBeGreaterThan(1500);
  expect(wrong).toEqual([]);
});

test('titles, first cards and letters fit their places', () => {
  function fits(text: string, limit: number) {
    expect(text.trim().split(/\s+/).length, text).toBeLessThanOrEqual(limit);
  }
  for (const name of Object.values(words.FIELD_NAMES)) fits(name, 6);
  for (const line of Object.values(words.FIELD_LINES)) fits(line, 16);
  for (const line of Object.values(words.FIELD_WORDS)) fits(line, 16);
  for (const map of Object.values(words.MAP_WORDS)) {
    fits(map.name, 6);
    fits(map.offers, 12);
    fits(map.card, 40);
  }
  for (const { line, about } of Object.values(words.EPISODE_INVITATIONS)) {
    fits(line, 12);
    fits(about, 40);
  }
  for (const { line, paragraph } of Object.values(words.SCENARIO_INVITATIONS)) {
    if (line) fits(line, 12);
    fits(paragraph, 40);
  }
  for (const cardSet of Object.values(words.CARD_TEXTS)) for (const text of cardSet) fits(text, 25);
  for (const title of Object.values(words.EPISODE_NAMES)) fits(title, 6);
  for (const plan of Object.values(words.LENS_NAMES)) fits(plan, 4);
  for (const play of BOOKS) {
    fits(play.name, 6);
    fits(play.line, 12);
    for (const text of play.cards) fits(text, play.after ? 25 : 40);
    for (const moment of play.moments) {
      fits(moment.says, moment.from ? 55 : 45);
      for (const answer of moment.choices) {
        fits(answer.button, 5);
        if (answer.tells) fits(answer.tells, 30);
      }
    }
    for (const end of [play.won, play.lost]) {
      fits(end.title, 6);
      fits(end.say, 25);
    }
    fits(play.won.thanks.line, 25);
    for (const branch of play.won.you) fits(branch.say, 25);
  }
});

test('the writer reads the same sailing dates and order reasons as the player', () => {
  expect(readSubject('orders').includes('wedding in November')).toBe(false);
  expect(readSubject('orders').includes('No pay yet')).toBe(true);
  expect(readSubject('scenario:the-mark').includes('November to February')).toBe(true);
  expect(readSubject('scenario:the-mark').includes('Plain or better,')).toBe(true);
});

test('the reader distinguishes a person from a thing and includes alternate lines', () => {
  const driver = readSubject('person:cart');
  expect(driver).toContain(PEOPLE_CARDS.cart!.about);
  expect(driver).toContain(words.VOICES.cartEmpty[0]);
  expect(driver).toContain(words.VOICES.cartFull.at(-1)!);
  expect(driver).not.toContain(THING_CARDS.cart!.about);
  const temple = readSubject('temple');
  expect(temple).toContain(BUILDING_CARDS.temple!.says.winter!.at(-1)!);
  expect(temple).toContain(words.STAGES.opening.gives);
  expect(readSubject('Large baths')).toContain(BUILDING_CARDS.largeBaths!.about);
  const hills = readSubject('map:faesulae');
  expect(hills).toContain(GATE_CARDS.faesulae.says.winter!.at(-1)!);
  for (const line of Object.values(words.HILL_GUIDE)) expect(hills).toContain(line);
  expect(readSubject(BOOKS[0].id)).toContain(BOOKS[0].lost.say);
  for (const [id, gate] of Object.entries(SCENARIO_GATES)) {
    const story = readSubject(id);
    expect(story).toContain(gate.about);
    expect(story).toContain(gate.says.winter!.at(-1)!);
  }
  expect(readSubject('level:calm')).toContain(words.levelDescription('calm'));
  expect(readSubject('plans')).toContain(words.LENS_NAMES.safety);
  expect(readSubject('piece:pool')).toContain(words.PIECE_WORDS.help.water);
  const letter = BOOKS.flatMap((s) => s.moments).find((m) => m.from && m.choices.length)!;
  expect(readSubject(`letters:${letter.from}`)).toContain(letter.choices[0].button);
  expect(readSubject('no such subject')).toBe('');
});

test('the whole reading includes both buyers, the council, panels, warnings and every ending', () => {
  const reading = readSubject('--all');
  for (const name of ['Salvius of Pisae', 'Larthia of Cortona', 'Marcus Petronius'])
    expect(reading).toContain(name);
  for (const line of [words.FREE_HUNGER.buy, words.NEED_CAUSES.food, words.FIRE_NEWS.smoke])
    expect(reading).toContain(line);
  for (const { id, won, lost } of BOOKS) {
    expect(reading).toContain(won.thanks.line);
    expect(reading).toContain(id === 'the-mark' ? words.markCount(lost.say) : lost.say);
  }
});

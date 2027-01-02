import { expect, test } from 'bun:test';
import { DESIGNS, PIECES } from '../src/data/beauty';
import { BUILDINGS } from '../src/data/buildings';
import { CROSSINGS } from '../src/data/crossings';
import { HOME_EPISODES } from '../src/data/episodes';
import { STEP_COUNTS_ONE } from '../src/data/episodes/one';
import { FREE_EVENTS } from '../src/data/freePlay';
import { GOOD_DEFS } from '../src/data/goods';
import { handbook } from '../src/data/handbook';
import { enabled, type Rules, references } from '../src/data/handbook/page';
import { BOOK, indexOfPages } from '../src/data/handbook/reader';
import { scene } from '../src/data/handbook/scenes';
import { MAX_FLOORS } from '../src/data/homes';
import { IRON } from '../src/data/iron';
import { COMUM, VALLEY } from '../src/data/maps';
import { MODES, OLD_FREE_PLAY } from '../src/data/modes';
import { RANKS } from '../src/data/rank';
import { PIT } from '../src/data/rockFields';
import { BOOKS, SCENARIOS, scenarioOf } from '../src/data/scenarios';
import { BANKS } from '../src/data/stone';
import { JOB_NAMES, ROUND_NAMES, THING_NAMES } from '../src/data/text';
import { EVENT_LINES } from '../src/data/text/notices';
import { SECOND_CHANNEL, SECOND_WATER } from '../src/data/works';
import { loadTown, saveTown } from '../src/sim/save';
import { rulesOfScenario } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { tools } from '../src/sim/story';
import { Town } from '../src/sim/town';
import { bookParts } from '../src/ui/handbook/bookArt';
import { bookRules } from '../src/ui/handbook/rules';
import { during } from './switches';

const pages = handbook();
const byId = new Map(pages.map((p) => [p.id, p]));
/** The book of a town in which every part of the game is on. */
const everything = new Map(
  handbook(
    Object.assign(Object.create(MODES.freePlay), {
      pit: true,
      vines: true,
      coin: true,
      barley: true,
      drought: true,
      snow: true,
      flood: true,
      storm: true,
      beer: true,
      raids: true,
      seaRaids: true,
    }),
  ).map((p) => [p.id, p]),
);
test('the town has a page for every place, walker, good and step up', () => {
  expect(byId.size).toBe(pages.length);
  // Check the book with every switch on. A new row needs a page even if its author forgot to enable it. Only old saves can keep a yard after its tool goes.
  const omitted = new Map<string, string>();
  if (!tools(new Town(VALLEY, 'freePlay')).includes('yard')) {
    omitted.set('b-yard', 'Old saves keep the building. New towns cannot buy one.');
    omitted.set('p-yard', 'Only the retired yard sends a builder.');
  }
  function check(prefix: string, table: object) {
    for (const key of Object.keys(table)) {
      const id = prefix + key;
      expect(everything.has(id), id).toBe(!omitted.has(id));
    }
  }
  check('b-', BUILDINGS);
  check('p-', JOB_NAMES);
  check('p-', ROUND_NAMES);
  check('g-', GOOD_DEFS);
  check('o-', PIECES);
  check('design-', DESIGNS);
  check('x-', CROSSINGS);
  check('t-', THING_NAMES);
  check('home-', MAX_FLOORS);
  for (const rank of RANKS) expect(byId.has(`rank-${rank.id}`), rank.id).toBe(true);
  for (const page of pages) {
    expect(page.title, page.id).toBeTruthy();
    expect(page.intro, page.id).toBeTruthy();
    expect(JSON.stringify(page), page.id).not.toMatch(/\{\w+\}|undefined|NaN/);
    if (page.chapter === 'People') expect(page.quote, page.id).toBeTruthy();
    if (page.chapter === 'Buildings' || page.chapter === 'People') expect(page.tip, page.id).toBeTruthy();
  }
});
test('only practical warnings and advice belong in the handbook', () => {
  const search = indexOfPages(pages);
  for (const e of FREE_EVENTS)
    expect(byId.has(`event-free-${e.id}`), e.id).toBe(e.kind !== 'news' && enabled(MODES.freePlay, e.id));
  for (const ep of HOME_EPISODES) {
    for (const e of ep.events) {
      expect(byId.has(`event-${ep.id}-${e.id}`), e.id).toBe(false);
      const line = EVENT_LINES[e.id as keyof typeof EVENT_LINES];
      if (typeof line === 'string') expect(search(line), e.id).toHaveLength(0);
    }
    for (const s of ep.steps) expect(byId.has(`step-${ep.id}-${s.id}`), s.id).toBe(false);
  }
  expect(pages.filter((p) => p.chapter === 'Scenarios')).toHaveLength(SCENARIOS.length);
  for (const s of BOOKS) {
    const page = byId.get(`story-${s.id}`)!;
    expect(page.facts!.length).toBe(3 + s.goals.filter((g) => g.main).length);
    for (const m of s.moments) {
      expect(byId.has(`letter-${s.id}-${m.id}`)).toBe(false);
      if (m.says.length > 40) expect(search(m.says)).toHaveLength(0);
    }
  }
  expect(search('a wedding in Pisae')).toHaveLength(0);
});
test('the wedding handbook gives each late crop its own press and last planting date', () => {
  const advice = byId.get('story-the-wedding-ladder')!.paragraphs!.join(' ');
  expect(advice).toMatch(/Wine press[^.]*March 23 BCE/);
  expect(advice).toMatch(/Olive press[^.]*May 23 BCE/);
});
test('the first checks, ladder and supplies follow the same rules as the panels', () => {
  const text = (id: string) => JSON.stringify(byId.get(id));
  expect(text('stuck')).toMatch(/Hands.*Food ahead.*Coins.*The sign/);
  expect(text('growth')).toContain('The door is loud');
  expect(byId.get('growth')!.ladder).toHaveLength(MAX_FLOORS.length);
  for (const page of pages) expect(JSON.stringify(page), page.id).not.toMatch(/\bunits?\b/i);
  expect(text('b-bakery')).toContain('2 loads of [g-grain|grain]');
  expect(text('g-grain')).toContain('b-food');
  expect(text('g-cloth')).toContain('b-goods');
  expect(text('g-wood')).toContain('b-baths');
  // The builders do other work. No page may say that again, whatever its name.
  for (const page of pages) expect(JSON.stringify(page), page.id).not.toContain('keep the walls');
  expect(text('money')).toContain('−1,000');
  expect(text('fields')).toContain('April');
  const months = byId.get('fields')!.facts!;
  expect(months[3][2]).not.toContain('Vegetables');
  expect(months[4][2]).toContain('Vegetables');
  for (const term of ['Keep on disk', 'Open from disk', 'Put aside', 'Play here'])
    expect(text('saving')).toContain(term);
});
test('only pages about particular towns carry a label', () => {
  for (const page of pages) expect(page.scope ?? '', page.id).not.toContain('vary by town');
  for (const id of ['keys', 'saving', 'money', 'water', 'quiet', 'rounds', 'stuck', 'b-well'])
    expect(byId.get(id)!.scope, id).toBeUndefined();
  expect(byId.get('first')!.scope).toBe('Story');
  for (const id of ['fields', 'vines', 'b-winePress', 'b-olivePress', 'g-barley'])
    expect(byId.get(id)!.scope).toBe('New free towns and some scenarios');
  expect(byId.get('beauty')!.scope).toBe('Free play and scenarios');
  expect(byId.get('event-free-credit')!.scope).toBeUndefined();
  expect(byId.get('event-free-coinsLast')!.scope).toBe('Free play and scenarios');
  expect(byId.get('event-free-noLand')!.scope).toBe('Free play and scenarios');
  expect(byId.get('event-free-stoneFull')!.scope).toBe('New free towns');
});
test('the stone yard and its ox belong to towns that opened pits', () => {
  const before = new Map(handbook({ ...MODES.freePlay, pit: false }).map((p) => [p.id, p]));
  const rocks = Object.keys(BANKS).map((rock) => `rock-${rock}`);
  for (const id of ['quarry', 't-pit', 't-rockField', 'great-block', 'old-pit', 'p-ox', ...rocks]) {
    expect(byId.get(id)?.scope, id).toBe('New free towns');
    expect(before.has(id), id).toBe(false);
  }
  const yard = byId.get('quarry')!;
  expect(yard.scene).toBe('quarry');
  expect(yard.intro).toContain(`${PIT.reach} tiles`);
  for (const [rock, bank] of Object.entries(BANKS)) {
    const row = yard.facts!.find(([name]) => name === `[rock-${rock}]`)!;
    expect(row[2], rock).toBe(String(bank.perYear));
  }
  expect(byId.get('p-woodman')!.intro).toContain('ox');
  expect(before.get('p-woodman')!.intro).not.toContain('ox');
  expect(before.get('b-quarry')!.intro).toContain('bank');
  for (const p of before.values())
    for (const link of references(p)) expect(before.has(link), `${p.id} → ${link}`).toBe(true);
});
test('the first year, baths and water supply follow the rules of the open town', () => {
  const old = handbook(Object.assign(Object.create(OLD_FREE_PLAY), { pleasant: false, fuel: false }));
  const wood = old.find((p) => p.id === 'g-wood')!;
  expect(wood.facts!.flat().join(' ')).not.toContain('b-baths');
  expect(
    old
      .find((p) => p.id === 'growth')!
      .ladder![3].rows.flat()
      .join(' '),
  ).not.toContain('Pleasant');
  for (const r of [OLD_FREE_PLAY, ...SCENARIOS.map((s) => rulesOfScenario(s.id))]) {
    const list = handbook(r);
    const ids = new Set(list.map((p) => p.id));
    for (const id of ['fields', 'ditches', 'b-farmhouse', 'b-pump', 'first-free'])
      expect(ids.has(id), id).toBe(r.fields && r.water);
    expect(ids.has('b-farm')).toBe(true);
    const conduit = list.find((p) => p.id === 'b-conduit')!;
    expect(conduit.tip!.includes(String(SECOND_WATER))).toBe(r.secondChannel);
    expect(conduit.facts!.some((row) => row[1].startsWith(`${SECOND_CHANNEL.coins} coins`))).toBe(
      r.secondChannel,
    );
    for (const p of list)
      for (const link of references(p)) expect(ids.has(link), `${p.id} → ${link}`).toBe(true);
  }
});
test('links work even with a town feature turned off', () => {
  const check = (rules: Rules) => {
    const list = handbook(rules),
      ids = new Set(list.map((p) => p.id));
    for (const page of list)
      for (const target of references(page)) expect(ids.has(target), `${page.id} → ${target}`).toBe(true);
    return ids;
  };
  check(MODES.freePlay);
  for (const id of references({
    id: 'contents',
    title: BOOK.contents,
    chapter: BOOK.name,
    intro: BOOK.index,
  }))
    expect(byId.has(id), id).toBe(true);
  check(
    Object.assign(Object.create(MODES.freePlay), {
      pit: true,
      vines: true,
      coin: true,
      barley: true,
      drought: true,
      snow: true,
      flood: true,
      storm: true,
      beer: true,
    }),
  );
  for (const key of [
    'fields',
    'water',
    'bigTown',
    'beauty',
    'handsome',
    'theatre',
    'stone',
    'pit',
    'porters',
    'news',
    'fire',
    'blocks',
    'crossings',
    'snow',
    'flood',
    'storm',
  ]) {
    const rules = Object.create(MODES.freePlay);
    rules[key] = false;
    const ids = check(rules);
    for (const name of [
      'b-farmhouse',
      'b-theatre',
      'b-aqueduct',
      'b-quarry',
      'p-porter',
      'p-farmer',
      'g-stone',
      'g-vegetables',
    ]) {
      expect(ids.has(name), name).toBe(enabled(rules, name.slice(2)));
    }
  }
});
test('a town without floods still has a river, and Calm has only the page for snow', () => {
  const old = during({ snow: false, flood: false, storm: false }, () =>
    saveTown(new Town(VALLEY, 'freePlay')),
  );
  const weather = (town: Town) => {
    const ids = new Set(handbook(bookRules(town)).map((p) => p.id));
    expect(ids.has('t-river')).toBe(true);
    expect(ids.has('event-free-riverRises')).toBe(ids.has('river'));
    return ['river', 'storm', 'snow'].filter((id) => ids.has(id));
  };
  expect(weather(loadTown(old).town!)).toEqual([]);
  expect(weather(new Town(VALLEY, 'freePlay', 'calm'))).toEqual(['snow']);
  expect(weather(new Town(COMUM, 'freePlay'))).toEqual(['storm', 'snow']);
  expect(weather(new Town(VALLEY, 'freePlay'))).toEqual(['river', 'storm', 'snow']);
  for (const def of SCENARIOS) {
    const town = buildScenario(def).town;
    expect(weather(town)).toEqual(def.id === 'her-line' ? ['river'] : []);
    if (def.id === 'her-line') {
      const river = handbook(bookRules(town)).find((p) => p.id === 'river')!;
      expect(river.scope).toBe('Her line');
      expect(river.paragraphs?.join(' ')).toContain('8 free hands');
      expect(river.intro).not.toContain('free of floods');
    }
  }
});
test('parallel additions wait for their own switch', () => {
  for (const [key, flag] of Object.entries({
    ox: 'pit',
    winePress: 'vines',
    olivePress: 'vines',
    mint: 'coin',
    barley: 'barley',
    drySpring: 'drought',
    snow: 'snow',
    riverRises: 'flood',
    stormOver: 'storm',
    // Who has barley may read about the brewer before he comes.
    brewhouse: 'barley',
  })) {
    expect(enabled({ ...MODES.freePlay, [flag]: false }, key)).toBe(false);
    expect(enabled({ ...MODES.freePlay, [flag]: true }, key)).toBe(true);
  }
});
test('the first story street has its own six plots between the well and the gate', () => {
  const first = byId.get('first')!.scene!;
  expect(first).not.toBe(byId.get('quiet')!.scene!);
  const plan = scene(first);
  const names = plan.pieces.map(([name]) => name.split('_')[0]);
  expect(names.filter((name) => name === 'plot')).toHaveLength(STEP_COUNTS_ONE.plots);
  expect(names).toContain('gate');
  expect(names).toContain('well');
  expect(plan.ground.some(([, , , , patch]) => patch === 9)).toBe(true);
});
test('each illustration has a sprite on the sheets', async () => {
  const art = await Bun.file('art/out/sprites.json').json();
  for (const p of [...pages, ...everything.values()]) {
    if (/^[bpogx]-/.test(p.id)) expect(p.picture, p.id).toBeTruthy();
    if (p.chapter === 'How it works') {
      if (
        ['money', 'taxes', 'prices', 'silver', 'coin', 'saving', 'families', 'levels', 'not-free'].includes(
          p.id,
        )
      )
        expect(p.scene, p.id).toBeUndefined();
      else expect(p.scene, p.id).toBeTruthy();
      expect(p.picture, p.id).toBeUndefined();
    }
    const names = p.picture ? [p.picture] : [];
    if (p.scene) {
      expect(p.caption, p.id).toBeTruthy();
      const plan = scene(p.scene, p.ladder);
      expect(plan.ground.length, p.id).toBeGreaterThan(0);
      expect(plan.marks.length, p.id).toBeGreaterThan(0);
      expect(plan.pieces.length, p.id).toBeGreaterThan(0);
      names.push(...plan.pieces.map(([name]) => name));
    }
    for (const key of names)
      for (const { name } of bookParts(key)) expect(art[name], `${p.id} ${name}`).toBeTruthy();
  }
});
test('barley, his beer and the dry spring tell the numbers of the rules, and promise no riches', () => {
  const text = (id: string) => JSON.stringify(everything.get(id));
  expect(text('b-brewhouse')).toContain('up to 4 loads');
  expect(text('b-brewhouse')).toContain('15 coins');
  expect(text('brewer')).toContain('2 loads of [g-beer|beer] a year for 80 coins each');
  expect(text('brewer')).toContain('no way to grow rich');
  expect(text('dry-spring')).toContain('one spring in 8');
  expect(text('g-beer')).toContain('b-food');
  for (const id of ['brewer', 'b-brewhouse', 'g-beer', 't-brewer', 't-beerMule'])
    expect(everything.get(id)!.scope, id).toBe('New towns at Comum');
});
test('search favours a name or a question over a passing mention', () => {
  const search = indexOfPages(pages);
  expect(search('bakery')[0].id).toBe('b-bakery');
  expect(search('Why does nobody come?')[0].id).toBe('home-0');
  expect(search('level up')[0].id).toBe('growth');
});

test('the handbook offers the warnings and winter journeys of this town', () => {
  const book = (town: Town) => {
    const pages = handbook(bookRules(town));
    const ids = new Set(pages.map((page) => page.id));
    expect(pages.flatMap(references).filter((id) => !ids.has(id))).toEqual([]);
    return new Map(pages.map((page) => [page.id, page]));
  };
  const calm = book(new Town(COMUM, 'freePlay', 'calm'));
  expect(calm.has('event-free-nearRuin')).toBe(false);
  expect(calm.has('event-free-winterRoad')).toBe(false);
  expect(calm.has('gold-sand')).toBe(true);
  expect(calm.get('levels')!.paragraphs!.join(' ')).toContain('gold');
  const steady = book(new Town(VALLEY, 'freePlay'));
  expect(steady.has('event-free-winterRoad')).toBe(false);
  expect(steady.has('event-free-quayWinter')).toBe(true);
  const town = new Town(VALLEY, 'freePlay', 'stern');
  const stern = book(town);
  expect(stern.has('event-free-winterRoad')).toBe(true);
  expect(stern.has('event-free-quayWinter')).toBe(false);
  expect(stern.get('lamp')!.intro).toContain('December');
  expect(stern.has('gold-sand')).toBe(false);
  const old = book(during({ levels: false, news: false }, () => new Town(VALLEY, 'freePlay', 'stern')));
  expect(old.has('event-free-winterRoad')).toBe(false);
  expect(old.has('event-free-quayWinter')).toBe(true);
  expect(old.has('lamp')).toBe(false);
  const mark = book(buildScenario(scenarioOf('the-mark')).town);
  expect(mark.has('lamp')).toBe(false);
  expect(mark.has('event-free-quayWinter')).toBe(false);
  expect(mark.get('event-free-foodFirst')!.intro).toContain('quay');
  expect(mark.get('event-free-foodLast')!.intro).toContain('beans');
});

// docs/review/49-code-stories.md, the small findings.
test('the book knows the port, the beach, the beds and the level Calm', () => {
  const text = (id: string) => JSON.stringify(byId.get(id));
  for (const id of ['dry-spring', 'river', 'storm'])
    expect(JSON.stringify(everything.get(id)), id).toContain('Calm');
  expect(text('b-ironworks')).toContain(`${IRON.hands} on a beach, ${BUILDINGS.ironworks.jobs} at a mine`);
  expect(text('trade')).toContain('beds above a Market hall');
  // A partner with a barge who moors at a pier pays it too: see moorsAtPort in sim/posts.ts.
  expect(text('posts')).not.toContain('Partners who come only to a port pay');
});

import { expect, test } from 'bun:test';
import { textHash } from '../src/data/hash';
import { VALLEY } from '../src/data/maps';
import { BUILDING_NAMES } from '../src/data/text';
import {
  ALSO,
  ANSWERS,
  AT_HOME,
  BY_SEASON,
  CARTERS,
  FULL_STORE,
  GOODBYE,
  partOf,
  type Speaker,
  STREET_NAMES,
  type Subject,
  TROUBLES,
} from '../src/data/text/answers';
import { VOICES } from '../src/data/text/voices';
import { WORKS } from '../src/data/works';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { warningOf } from '../src/sim/fire';
import { tileAt } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { newBuilding, Town } from '../src/sim/town';
import type { Bld, Kind, Walker } from '../src/sim/types';
import { newWarBook } from '../src/sim/war/book';
import { answer, lineId, personOf, remember, thoughts } from '../src/ui/answer';
import { faceSvg } from '../src/ui/faces';

const speakers = Object.keys(ANSWERS) as Speaker[];
const forbidden =
  /\b(okay|ok|boss(?:es)?|jobs?|minutes?|percents?|money|guys?|stress|coffees?|tomato(?:es)?|potato(?:es)?|sugars?|slaves?|xp|npcs?|buffs?|debuffs?|quests?|unlocks?|upgrades?|optimi[sz]e|resources?|gameplay|awesome|glorious|mighty|epic|behold|destiny|delve|seamless)\b/i;
function checkLine(line: string) {
  expect(line, line).not.toMatch(forbidden);
  expect(line, line).not.toMatch(/[!{}‒–—―]|--|undefined|null/);
  expect(line.trim().split(/\s+/).length, line).toBeLessThanOrEqual(22);
  expect(line, line).toMatch(/^[^.?]+[.?]( [^.?]+[.?])?$/);
}
const oldLines = new Set<string>(Object.values(VOICES).flat());
test('every line is new, short and complete', () => {
  const all = [
    ...Object.values(ANSWERS).flatMap((row) => Object.values(row).flat()),
    ...Object.values(AT_HOME).flat(),
    ...Object.values(ALSO).flat(),
    ...Object.values(BY_SEASON).flat(),
    ...Object.values(CARTERS),
    ...Object.values(FULL_STORE),
    ...Object.values(GOODBYE),
  ];
  expect(speakers.length).toBeGreaterThanOrEqual(16);
  expect(all.length).toBeGreaterThanOrEqual(350);
  const old = new Set<string>(Object.values(VOICES).flat());
  for (const line of all) {
    checkLine(line);
    expect(old.has(line), line).toBeFalse();
    old.add(line);
  }
  expect(new Set(all.map((line) => textHash(line))).size).toBe(all.length);
});

function street() {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = 10000;
  t.pave(Array.from({ length: 26 }, (_, i) => tileAt(t, 3 + i, 24)));
  const home = t.place('plot', 10, 25)!;
  Object.assign(home, { site: 0, live: true, floors: 2 });
  const shop = t.place('food', 14, 25)!;
  shop.site = 0;
  t.rebuild();
  const book = t.state.freePlay!;
  const family = t.state.blds.find((b) => b.kind === 'family')!;
  const place = (kind: Kind) => {
    const b = newBuilding(t.state.next++, kind, 18, 25);
    if (kind === 'temple') b.work!.done = WORKS.temple.length;
    t.state.blds.push(b);
    t.rebuild();
    return b;
  };
  return { t, book, home, shop, family, place };
}
type Street = ReturnType<typeof street>;
function walker(b: Bld, job: Walker['job'], extra: Partial<Walker> = {}): Walker {
  return { id: 123, job, bld: b.id, path: [0], t: 0, i: 0, wait: 0, ...extra };
}
function passer({ t, home, shop }: Street, speaker: Speaker) {
  const round = (kind: Kind) => {
    shop.kind = kind;
    return walker(shop, 'round');
  };
  switch (speaker) {
    case 'seller':
      return round('food');
    case 'watch':
      return round('watch');
    case 'builder':
      return round('yard');
    case 'pots':
      return round('goods');
    case 'driver':
      return walker(shop, 'cart', { units: 40, carry: 'grain' });
    case 'porter':
      return walker(shop, 'cart', { units: 4, carry: 'grain', place: home.id });
    case 'carrier':
      return walker(shop, 'cart', { units: 0, carry: 'grain' });
    case 'player':
      return walker(shop, 'cart', { show: 1 });
    case 'farmer':
      return walker(shop, 'farmer');
    case 'pigs':
    case 'shepherd':
      shop.kind = speaker === 'pigs' ? 'pigs' : 'sheep';
      return walker(shop, 'herder');
    case 'woodman':
      return walker(shop, 'woodman');
    case 'fisher':
      return walker(shop, 'boat');
    case 'merchant':
    case 'boatman':
      return walker(shop, speaker === 'boatman' ? 'barge' : 'merchant');
    case 'pilgrim':
      return walker(shop, 'stranger');
    case 'pedlar':
      return walker(shop, 'pedlar');
    case 'newcomer':
      return walker(home, 'mover');
    case 'leaver':
      return walker(home, 'mover', { leaves: true });
    default:
      // The looks of the people decide who is who, and the artist may add one.
      for (let id = 1; ; id++) {
        const w = walker(home, 'resident', { id });
        if (personOf(t, w).speaker === speaker) return w;
      }
  }
}

const states: Record<Subject, (s: Street, w: Walker) => void> = {
  hunger: ({ place }) => {
    Object.assign(place('plot'), { live: true, site: 0, floors: 2, hungry: 2 });
  },
  water: ({ home }) => {
    delete home.at.water;
  },
  shrine: ({ home }) => {
    delete home.at.shrine;
  },
  fire: ({ t, book, home }) => {
    book.fire = { month: t.month() - warningOf(book), id: home.id };
  },
  short: ({ family }) => {
    family.stock.grain = 4;
  },
  hands: ({ family }) => {
    family.staffed = false;
  },
  idle: ({ t, home }, w) => {
    t.state.walkers = [...Array.from({ length: 4 }, (_, i) => walker(home, 'resident', { id: 500 + i })), w];
    for (const b of t.state.blds) b.staffed = false;
  },
  tax: ({ book, place }) => {
    place('clerks').staffed = true;
    book.taxes!.rate.small = 'heavy';
  },
  debt: ({ book }) => {
    book.loans = { owe: { left: 51, months: 3, part: 17, missed: 0 } };
  },
  flood: ({ book, t }) => {
    book.flood = { last: 6 };
    t.state.tick = Math.floor(8.7 * MONTH);
  },
  drought: ({ book, t }) => {
    t.state.tick = 25 * MONTH;
    book.drought = { last: 25 };
  },
  raid: ({ book, t, home }) => {
    book.war = newWarBook('raids');
    book.war.coming = { who: 'road', told: t.month(), due: t.month() + 4, men: 10, seed: 1, aim: home.id };
  },
  coin: ({ book }) => {
    book.coin = { state: 'short', since: 0 };
  },
  mint: ({ book }) => {
    book.coin = { state: 'struck', since: 0, picture: 'hare' };
  },
  opening: ({ book, t, place }) => {
    place('baths');
    book.opened = { baths: today(t).year };
  },
  feast: ({ t, home, place }) => {
    const temple = place('temple');
    t.state.walkers.push(walker(home, 'resident', { stays: 12, place: temple.id }));
  },
  rank: ({ book }) => {
    book.rank = 1;
    book.rankSeen = 0;
  },
  harvest: ({ t, book, place }) => {
    t.state.tick = 3 * MONTH;
    book.fields = { 42: { crop: 'wheat', grown: 500, made: 500, farm: place('farmhouse').id } };
  },
  partner: (_, w) => {
    if (w.job === 'merchant' || w.job === 'barge')
      w.trip = { partner: 'pisae', stops: [], load: {}, year: -27 };
  },
  oldFlood: past('river'),
  oldRaid: past('raidPaid'),
  oldRank: past('vicus'),
  oldHunger: past('hunger'),
  oldFeast: past('greatTemple'),
};
function past(line: string) {
  return ({ t, book }: Street) => {
    t.state.tick = 36 * MONTH;
    book.annals = [{ year: today(t).year - 3, line, people: 80, coins: 20, sold: 0 }];
  };
}
for (const state of Object.keys(states) as Subject[]) {
  test(`every speaker has a true answer for ${state} or leaves it to others`, () => {
    let witnesses = 0;
    for (const speaker of speakers) {
      const s = street();
      const w = passer(s, speaker);
      states[state](s, w);
      const { t } = s;
      expect(personOf(t, w).speaker, speaker).toBe(speaker);
      const choices = thoughts(t, w);
      const found = choices.find((c) => c.subject === state);
      const written = partOf(speaker)[state];
      const lines = Array.isArray(written) ? written : written ? [written] : [];
      const selected = choices.filter((c) => c.subject === state).map((c) => c.says);
      if (Array.isArray(written)) {
        const count = Math.ceil(lines.length / 2);
        expect(lines.slice(0, count)).toContain(selected[0]);
        expect(selected.slice(1)).toEqual(lines.slice(count));
      } else expect(selected, speaker).toEqual(lines);
      if (found) {
        witnesses++;
        const heard = new Set(choices.slice(0, choices.indexOf(found)).map((c) => textHash(c.says)));
        expect(answer(t, w, heard).thought).toEqual(found);
      }
      for (const choice of choices) {
        // The old lines have a law of their own: see voice.test.ts.
        if (oldLines.has(choice.phrase ?? '') || oldLines.has(choice.says))
          expect(choice.says).not.toMatch(/[{}]|undefined/);
        else if (choice.subject !== 'work') checkLine(choice.says);
        expect(choice.fact ?? '').not.toMatch(/[{}]|undefined|null|NaN/);
        if (choice.place !== undefined) expect(t.bld(choice.place)).toBeDefined();
      }
    }
    expect(witnesses).toBeGreaterThan(0);
  });
}

test('a late delivery ends personal and town hunger before the monthly count clears', () => {
  const s = street();
  const w = passer(s, 'child');
  const { t, home } = s;
  home.hungry = 2;
  const first = answer(t, w, new Set()).thought!;
  expect(first).toMatchObject({ subject: 'hungry', place: home.id });
  expect(answer(t, passer(s, 'merchant'), new Set()).thought?.subject).toBe('hunger');
  home.got.food = 1;
  expect(answer(t, w, new Set(), first.says).thought?.says).not.toBe(first.says);
  expect(thoughts(t, w).some((c) => c.subject === 'hunger' || c.subject === 'hungry')).toBeFalse();
});
test('a death at this door, the home under repair and a stopped shop take precedence', () => {
  const s = street();
  const { t, home, shop, book } = s;
  const w = passer(s, 'woman');
  const war = newWarBook('raids');
  book.war = war;
  war.stone.push({ first: 0, family: 1, trade: 'kiln', home: home.id, month: 0 });
  expect(answer(t, w, new Set()).thought).toMatchObject({
    subject: 'mourning',
    fact: 'Our household mourns Titus',
    place: home.id,
  });
  war.stone[0].moved = true;
  home.risen = 0;
  home.site = 1;
  expect(answer(t, w, new Set()).thought?.subject).toBe('roof');
  shop.paused = true;
  expect(answer(t, passer(s, 'seller'), new Set()).thought).toMatchObject({
    subject: 'stopped',
    place: shop.id,
    fact: 'You stopped the work here',
  });
});
test('a long conversation goes back to the oldest line and leaves the town unchanged after reload', () => {
  const { t, home } = street();
  const w = walker(home, 'resident', { id: 7 });
  const save = saveTown(t);
  const again = loadTown(save).town!;
  const heard = new Set<number>();
  const spoken = thoughts(t, w);
  expect(spoken.length).toBeGreaterThanOrEqual(7);
  for (let turn = 0; turn < 40; turn++) {
    const a = answer(t, w, heard);
    expect(answer(again, w, heard)).toEqual(a);
    expect(a.thought).toEqual(spoken[turn % spoken.length]);
    remember(heard, a.thought);
  }
  expect(saveTown(t)).toEqual(save);
});

test('the carrier points at the full destination until space opens there', () => {
  const s = street();
  const { t, family, shop } = s;
  shop.stock.grain = 10000;
  for (const units of [4, 40]) {
    const w = walker(family, 'cart', { units, carry: 'grain', place: shop.id });
    const first = answer(t, w, new Set()).thought!;
    expect(first).toMatchObject({ subject: 'stopped', place: shop.id });
    expect(first.says).toBe(units === 4 ? FULL_STORE.porter : FULL_STORE.driver);
    shop.stock.grain = 0;
    expect(answer(t, w, new Set(), first.says).thought?.says).not.toBe(first.says);
    shop.stock.grain = 10000;
  }
});

test('winter grain, an overdrawn purse and a recent title need evidence', () => {
  const s = street();
  const { t, shop, book } = s;
  const w = passer(s, 'merchant');
  for (const b of t.state.blds) b.staffed = true;
  s.home.at.water = shop.id;
  s.home.at.shrine = shop.id;
  states.partner(s, w);
  w.trip!.stops.push({ good: 'grain', units: 12, way: 'in', place: shop.id, winter: 1 });
  expect(answer(t, w, new Set()).thought).toMatchObject({
    fact: 'Grain for the winter order',
    place: shop.id,
  });
  states.mint(s, w);
  expect(answer(t, w, new Set()).thought.subject).toBe('mint');
  shop.stock.grain = 1;
  const cart = walker(shop, 'cart', { units: 40, carry: 'grain' });
  expect(answer(t, cart, new Set()).thought.subject).toBe('mint');
  delete book.coin;
  w.trip!.stops.shift();
  book.rank = book.rankSeen = 1;
  book.annals = [{ year: today(t).year - 1, line: 'vicus', people: 80, coins: 20, sold: 0 }];
  t.state.money = -17;
  const now = thoughts(t, w);
  expect(now.find((c) => c.subject === 'debt')?.fact).toBe('The town owes 17 coins');
  expect(now.some((c) => c.subject === 'rank')).toBeTrue();
  t.state.money = 0;
  t.state.tick += 12 * MONTH;
  expect(
    thoughts(t, w).some(
      (c) => c.subject === 'rank' || c.subject === 'debt' || c.fact === 'Grain for the winter order',
    ),
  ).toBeFalse();
});

test('a change of round leaves the same watchman on duty', () => {
  const s = street();
  const w = passer(s, 'watch');
  const first = personOf(s.t, w);
  expect(personOf(s.t, { ...w, beat: 42, id: 358 })).toEqual(first);
});

test('the unsaved size of the outward load cannot change a reply on the way home', () => {
  const s = street();
  const w = passer(s, 'carrier');
  const { t } = s;
  for (const units of [0, 3]) {
    w.units = units;
    t.loads.set(w.id, 4);
    const before = answer(t, w, new Set());
    t.loads.clear();
    expect(before.person.speaker).toBe('carrier');
    expect(answer(t, w, new Set())).toEqual(before);
  }
});

test('everybody keeps one face, a child has the face of a child, and hunger shows on it', () => {
  const { t, home } = street();
  const unknown = faceSvg('nobody', '', 144);
  const seen = new Set<string>();
  for (let id = 1; id <= 200; id++) {
    const w = { id, job: 'resident', bld: home.id, path: [0], i: 0, t: 0 } as Walker;
    home.hungry = 0;
    const { speaker, face } = personOf(t, w);
    expect(personOf(t, w).face).toBe(face);
    expect(faceSvg(face, '', 144), face).not.toBe(unknown);
    expect(/^(girl|boy)/.test(face), face).toBe(speaker === 'child');
    expect(/^old(Man|Woman)/.test(face), face).toBe(speaker === 'elder');
    seen.add(face);
    home.hungry = 2;
    const sad = answer(t, w, new Set()).person.face;
    expect(sad).toBe(`${face}+worried`);
    expect(faceSvg(sad, '', 144)).not.toBe(faceSvg(face, '', 144));
  }
  expect(seen.size).toBeGreaterThan(4);
});

const plain = {
  fire: /\bfire\b/i,
  raid: /\braid\b/i,
  hunger: /hungry|no food/i,
  flood: /\bflood\b/i,
  short: /food/i,
  water: /water/i,
  drought: /dry/i,
  hands:
    /hands|too few|nobody else|one (boatman|shepherd|fisher) too few|other two|more people|few of us|few people|work alone/i,
};
test('each trade names eight troubles before its aside', () => {
  for (const who of speakers) {
    for (const subject of TROUBLES) {
      const lines = ANSWERS[who][subject];
      const count = ['porter', 'merchant', 'driver', 'man', 'woman', 'child'].includes(who) ? 3 : 2;
      expect(lines.length).toBe(2 * count - 1);
      const openings = lines.slice(0, count);
      expect(new Set(openings.map((line) => line.split(/[.?]/)[0])).size).toBe(count);
      for (const line of openings) {
        expect(line, line).toMatch(plain[subject]);
        expect(line).not.toMatch(/\b(sprig|sweepings|burrs|stubble|clod|bale|freight|hem|mesh|eaves)\b/i);
      }
    }
    if (who !== 'elder') expect(Object.values(ANSWERS[who]).flat().join(' ')).not.toContain('I shall');
  }
});

// One crowd with several of each trade. The first four questions are the reviewer's acceptance test.
for (const subject of [
  ...TROUBLES,
  'debt',
  'mint',
  'oldRaid',
  'oldRank',
  'idle',
  'mourning',
  'quiet',
] as const) {
  test(`ask twenty people in one town: ${subject}`, () => {
    const s = street();
    const { t, home, shop, book } = s;
    const people = Array.from({ length: 20 }, (_, i) => {
      const id = 100 + i;
      switch (i % 5) {
        case 0:
          return walker(shop, 'merchant', { id });
        case 1:
          return walker(shop, 'cart', { id, carry: 'grain', wanted: 3, units: 0, place: s.family.id });
        case 2:
          return walker(shop, 'cart', { id, carry: 'grain', wanted: 42, units: 0, place: s.family.id });
        default:
          return walker(home, 'resident', { id });
      }
    });
    if (subject === 'mourning') {
      book.war = newWarBook('raids');
      book.war.stone.push({ first: 0, family: 1, trade: 'kiln', home: home.id, month: 0 });
    } else if (subject !== 'quiet') states[subject](s, people[0]);
    t.state.walkers = people;
    shop.stock.grain = 1;
    for (const b of t.state.blds) {
      if (subject !== 'hands' && subject !== 'idle') b.staffed = true;
      if (subject !== 'water') b.at.water = shop.id;
      b.at.shrine = shop.id;
    }
    const names = new Map<number, string>();
    const mourning = new Set<number>();
    const firsts: string[] = [];
    const topics: string[] = [];
    let onTopic = 0,
      clear = 0,
      idle = 0;
    for (const w of people) {
      const own = new Set<number>();
      const { person, thought } = answer(t, w, own, undefined, { names, mourning });
      const first = (thought.phrase ?? thought.says).split(/[.?]/)[0];
      expect(firsts.slice(-5), first).not.toContain(first);
      expect(firsts.filter((one) => one === first).length, first).toBeLessThan(2);
      firsts.push(first);
      topics.push(thought.subject);
      names.set(w.id, person.name);
      expect(person.face).toMatch(/^(girl|boy|woman|man|oldMan|oldWoman)[A-F](\+\w+)*$/);
      expect(thought.says).not.toMatch(/…|^$/);
      if (thought.subject === subject || (subject === 'water' && thought.subject === 'noWater')) onTopic++;
      if (subject in plain && plain[subject as keyof typeof plain].test(thought.says)) clear++;
      if (thought.subject === 'idle') idle++;
      if (thought.subject === 'mourning') remember(mourning, thought);
      remember(own, thought);
      for (let turn = 1; turn <= 15; turn++) {
        const next = answer(t, w, own, undefined, { names, mourning, turn });
        expect(next.person.name).toBe(person.name);
        expect(next.thought.says).not.toMatch(/…|^$/);
        if (
          subject === 'fire' ||
          subject === 'raid' ||
          subject === 'hunger' ||
          subject === 'flood' ||
          subject === 'short'
        ) {
          expect(next.thought.subject).toBe(subject);
          const row = ANSWERS[person.speaker][subject];
          const pool = [thought.says, ...row.slice(Math.ceil(row.length / 2))];
          expect(next.thought.says).toBe(pool[turn % pool.length]);
        }
        remember(own, next.thought);
      }
    }
    expect(new Set(names.values()).size).toBe(20);
    expect(topics.filter((one) => one.startsWith('old')).length).toBeLessThanOrEqual(4);
    if (subject === 'mint') expect(onTopic).toBe(20);
    if (subject === 'quiet' || subject === 'oldRank') {
      expect(topics).toContain('work');
      expect(topics).toContain('season');
    }
    expect(idle).toBeLessThanOrEqual(4);
    if (subject in plain) {
      expect(onTopic).toBeGreaterThanOrEqual(16);
      expect(clear).toBeGreaterThanOrEqual(12);
    } else if (subject === 'quiet') expect(idle).toBeLessThanOrEqual(4);
    else if (subject === 'mourning') expect(onTopic).toBe(8);
    else if (subject === 'oldRank' || subject === 'oldRaid') expect(onTopic).toBeGreaterThan(0);
    else if (subject !== 'idle')
      expect(people.some((w) => thoughts(t, w).some((one) => one.subject === subject))).toBeTrue();
  });
}

test('the name in a mourning line does not make it a new line', () => {
  const s = street();
  const { t, home, book } = s;
  const w = passer(s, 'man');
  const war = newWarBook('raids');
  book.war = war;
  war.stone.push({ first: 0, family: 1, trade: 'kiln', home: home.id, month: 0 });
  const phrases = () => thoughts(t, w).filter((one) => one.subject === 'mourning');
  const before = phrases();
  war.stone[0].first = 4;
  expect(phrases().map(lineId)).toEqual(before.map(lineId));
  expect(phrases().map((one) => one.says)).not.toEqual(before.map((one) => one.says));
});

test('the target is private until the raid is announced and facts lead to the right page', () => {
  const s = street();
  const { t, home, book } = s;
  const w = passer(s, 'merchant');
  states.raid(s, w);
  book.war!.coming!.due = t.month() + 10;
  expect(answer(t, w, new Set()).thought).toMatchObject({
    fact: 'Raid expected in January',
    place: undefined,
  });
  book.war!.coming!.seen = true;
  expect(answer(t, w, new Set()).thought.place).toBe(home.id);
  states.debt(s, w);
  states.short(s, w);
  expect(thoughts(t, w).find((c) => c.subject === 'short')?.page).toBe('food');
  expect(thoughts(t, w).find((c) => c.subject === 'debt')?.page).toBe('money');
  home.family = 0;
  states.fire(s, w);
  expect(answer(t, w, new Set()).thought.fact).toBe('Home of the Perennii on fire');
});

test('a crowd larger than the list gets distinct names and only the two carters have their names', () => {
  for (const names of Object.values(STREET_NAMES)) {
    expect(new Set(names).size).toBeGreaterThanOrEqual(30);
    expect(names).not.toContain('Dama');
    expect(names).not.toContain('Philo');
  }
  const { t, family, place } = street();
  const granary = place('granary');
  t.state.walkers = Array.from({ length: 85 }, (_, i) =>
    walker(i % 2 ? family : granary, 'cart', { units: 40, carry: 'grain', id: 600 + i }),
  );
  const names = t.state.walkers.map((w) => personOf(t, w).name);
  expect(new Set(names).size).toBe(85);
  for (const name of ['Dama', 'Philo']) expect(names.filter((n) => n === name)).toHaveLength(1);
});

test('good news comes before spare hands and a quiet sixth answer is a single farewell', () => {
  const s = street();
  const w = passer(s, 'man');
  states.idle(s, w);
  states.rank(s, w);
  const topics = thoughts(s.t, w).map((one) => one.subject);
  expect(topics).toContain('rank');
  expect(topics.indexOf('idle')).toBeGreaterThan(topics.indexOf('rank'));
  for (const turn of [4, 5, 6, 11, 12])
    expect(answer(s.t, w, new Set(), undefined, { turn }).thought.subject === 'goodbye').toBe(turn % 6 === 5);
});

test('a raid that stands before the gate, or goes on into the next month, is no raid that is expected', () => {
  const s = street();
  const { t, book } = s;
  const w = passer(s, 'merchant');
  states.raid(s, w);
  const fact = () => answer(t, w, new Set()).thought.fact;
  const raid = book.war!.coming!;
  raid.due = t.month();
  expect(fact()).toBe('Raid expected in March');
  raid.waits = t.state.tick + 500;
  expect(fact()).toBe('The raid is at the gate');
  // Their three weeks run into the next month.
  raid.due = t.month() - 1;
  expect(fact()).toBe('The raid is at the gate');
  delete raid.waits;
  expect(fact()).toBe('The raid is at the gate');
});

test('the visitor of a god keeps his secret: no name of the street, and what the clerk knows of him', () => {
  const { t, home, place } = street();
  const temple = place('jupiter');
  home.at.water = home.at.shrine = home.id;
  for (const b of t.state.blds) b.staffed = true;
  const w = walker(temple, 'stranger');
  expect(personOf(t, w).name).toBe('Somebody');
  // Another one of them does not take a name away from the street.
  t.state.walkers = [walker(temple, 'stranger', { id: 5 }), w];
  expect(personOf(t, w).name).toBe('Somebody');
  const work = thoughts(t, w).filter((one) => one.subject === 'work');
  expect(work.length).toBeGreaterThan(0);
  for (const one of work) expect(one.fact).toStartWith('Nobody here knows this person.');
});

test('twenty porters in a row still name the danger, including after a redraw', () => {
  for (const subject of TROUBLES) {
    const s = street();
    const { t, shop } = s;
    const people = Array.from({ length: 20 }, (_, i) =>
      walker(shop, 'cart', { id: 500 + i, carry: 'grain', units: 0, wanted: 3, place: s.family.id }),
    );
    states[subject](s, people[0]);
    t.state.walkers = people;
    shop.stock.grain = 1;
    for (const b of t.state.blds) {
      b.at.shrine = shop.id;
      if (subject !== 'hands') b.staffed = true;
      if (subject !== 'water') b.at.water = shop.id;
    }
    const names = new Map<number, string>();
    const firsts: string[] = [];
    for (const w of people) {
      const own = new Set<number>();
      const { person, thought } = answer(t, w, own, undefined, { names });
      expect(person.speaker).toBe('porter');
      expect(thought.subject).toBe(subject);
      expect(thought.says).toMatch(plain[subject]);
      const first = thought.says.split(/[.?]/)[0];
      expect(firsts.slice(-5), first).not.toContain(first);
      expect(firsts.filter((one) => one === first).length, first).toBeLessThan(2);
      firsts.push(first);
      names.set(w.id, person.name);
      remember(own, thought);
      expect(answer(t, w, own, thought.says, { names }).thought.says).toBe(thought.says);
    }
  }
});

test('street names include the six local names and leave out the two nicknames', () => {
  for (const name of ['Vel', 'Larth', 'Arnth']) expect(STREET_NAMES.men).toContain(name);
  for (const name of ['Thana', 'Ramtha', 'Larthi']) expect(STREET_NAMES.women).toContain(name);
  expect(STREET_NAMES.men).not.toContain('Caecus');
  expect(STREET_NAMES.men).not.toContain('Bucco');
});

/** A street where everybody is content: no trouble, and nothing that a home asks for. */
function calm() {
  const s = street();
  s.home.at.water = s.home.at.shrine = s.shop.id;
  for (const b of s.t.state.blds) b.staffed = true;
  s.shop.stock.grain = 1;
  return s;
}
const said = (t: Town, w: Walker, subject: string) =>
  thoughts(t, w)
    .filter((one) => one.subject === subject)
    .map((one) => one.says);

test('who mourns, smells smoke or lost his roof says no goodbye', () => {
  const s = calm();
  const { t, home, book } = s;
  const w = passer(s, 'woman');
  const sixth = () => answer(t, w, new Set(), undefined, { turn: 5 }).thought.subject;
  expect(sixth()).toBe('goodbye');
  book.war = newWarBook('raids');
  book.war.stone.push({ first: 0, family: 1, trade: 'kiln', home: home.id, month: 0 });
  expect(sixth()).toBe('mourning');
  book.war.stone[0].moved = true;
  book.fire = { month: t.month(), id: home.id };
  expect(sixth()).toBe('smoke');
  delete book.fire;
  Object.assign(home, { risen: 0, site: 1 });
  expect(sixth()).toBe('roof');
});

test('the visitor of a god says his own six lines when nothing is wrong', () => {
  const { t, place } = calm();
  const temple = place('jupiter');
  temple.staffed = true;
  const w = walker(temple, 'stranger');
  expect(said(t, w, 'work').sort()).toEqual([...VOICES.godStranger].sort());
  expect(said(t, w, 'season')).toEqual([]);
});

test('news of the street comes after trouble and before work, and only from who lives there', () => {
  const news: [keyof typeof VOICES, (s: Street) => void][] = [
    [
      'afterRaid',
      ({ t, book }) => {
        book.war = newWarBook('raids');
        book.war.past.push({ who: 'road', month: t.month(), men: 9, how: 'won', ours: 5 } as never);
      },
    ],
    [
      'riverRises',
      ({ t, book }) => {
        book.flood = { last: t.month() };
      },
    ],
  ];
  // The day itself: the great circus runs as the small one did, and the Colosseum has guests.
  for (const [topic, kind, book] of [
    ['races', 'circus', 'races'],
    ['races', 'greatCircus', 'races'],
    ['guestsHere', 'amphitheatre', 'games'],
    ['guestsHere', 'colosseum', 'games'],
  ] as const)
    news.push([
      topic,
      ({ t, place }) => {
        const b = place(kind);
        b.work = { done: 4, running: false, ticksLeft: 0, got: {} };
        Object.assign(b, { [book]: { last: { tick: t.state.tick } } });
      },
    ]);
  for (const [topic, happens] of news) {
    const s = calm();
    const w = passer(s, 'woman');
    expect(said(s.t, w, 'news')).toEqual([]);
    happens(s);
    const now = said(s.t, w, 'news');
    expect(now.length, topic).toBe(2);
    for (const line of now) expect(VOICES[topic] as readonly string[]).toContain(line);
    const order = thoughts(s.t, w).map((one) => one.subject);
    expect(order.indexOf('news')).toBeLessThan(order.indexOf('work'));
    expect(said(s.t, passer(s, 'merchant'), 'news')).toEqual([]);
    s.home.hungry = 2;
    expect(answer(s.t, w, new Set()).thought.subject).toBe('hungry');
  }
});

test('while our men are out their families speak of them, and everybody else of the raid', () => {
  const s = calm();
  const { t, book } = s;
  const w = passer(s, 'woman');
  states.raid(s, w);
  const before = said(t, w, 'raid').length;
  book.war!.bands = [{ id: 1, unit: 'citizens', men: [], arms: {}, drill: 9, called: true } as never];
  const lines = said(t, w, 'raid');
  expect(lines.length).toBe(before + 2);
  for (const line of lines.slice(-2)) expect(VOICES.bandOut as readonly string[]).toContain(line);
  expect(said(t, passer(s, 'merchant'), 'raid').length).toBe(ANSWERS.merchant.raid.length - 2);
});

test('a whole year people speak of the Colosseum that opened, and not of the next year on', () => {
  for (const kind of ['colosseum', 'greatCircus'] as const) {
    const s = calm();
    const { t, place, home } = s;
    const w = passer(s, 'woman');
    const b = place(kind);
    home.at.water = home.at.shrine = s.shop.id;
    b.work = { done: 19, running: false, ticksLeft: 0, got: {}, ready: t.month() };
    const { subject, fact } = answer(t, w, new Set()).thought;
    expect([subject, fact]).toEqual(['opening', `Opened this year · ${BUILDING_NAMES[kind]}`]);
    const opened = today(t).year;
    while (today(t).year === opened) t.state.tick += MONTH;
    expect(said(t, w, 'opening')).toEqual([]);
  }
});

test('good news of the year comes before a far shrine and short hands, and after hunger', () => {
  const s = calm();
  const { t, home, shop } = s;
  const w = passer(s, 'woman');
  states.mint(s, w);
  delete home.at.shrine;
  shop.staffed = false;
  expect(answer(t, w, new Set()).thought.subject).toBe('mint');
  states.hunger(s, w);
  expect(answer(t, w, new Set()).thought.subject).toBe('hunger');
});

test('somebody who is asked again goes on with the line that he said longest ago', () => {
  const s = street();
  const { t, home } = s;
  Object.assign(home, { hungry: 2 });
  home.got.food = 0;
  const w = passer(s, 'child');
  const names = new Map<number, string>([[w.id, 'Clara']]);
  const own = new Set<number>();
  const lines: string[] = [];
  const say = (turn: number) => {
    const { thought } = answer(t, w, own, undefined, { names, turn });
    remember(own, thought);
    return thought.says;
  };
  for (let turn = 0; turn < 4; turn++) lines.push(say(turn));
  expect(new Set(lines).size).toBe(4);
  // The card was closed, and he is asked once more.
  for (let turn = 0; turn < 8; turn++) expect(say(turn)).toBe(lines[turn % 4]);
});

test('a child mourns as a child, and never says what a parent says', () => {
  const s = calm();
  const { t, home, book } = s;
  book.war = newWarBook('raids');
  book.war.stone.push({ first: 0, family: 1, trade: 'kiln', home: home.id, month: 0 });
  const names = new Map<number, string>();
  const mourning = new Set<number>();
  const own: readonly string[] = AT_HOME.childMourns;
  let children = 0;
  for (let id = 1; id <= 60; id++) {
    const w = walker(home, 'resident', { id });
    const { speaker } = personOf(t, w);
    const lines = said(t, w, 'mourning');
    expect(lines.length).toBeGreaterThanOrEqual(4);
    for (const line of lines) expect(own.includes(line), `${speaker}: ${line}`).toBe(speaker === 'child');
    if (speaker !== 'child') continue;
    children++;
    // Also when many families mourn, and each of them should say something else.
    const heard = new Set<number>();
    for (let turn = 0; turn < own.length; turn++) {
      const { thought } = answer(t, w, heard, undefined, { names, mourning, turn });
      expect(thought.subject).toBe('mourning');
      expect(own).toContain(thought.says);
      remember(heard, thought);
      remember(mourning, thought);
    }
  }
  expect(children).toBeGreaterThan(3);
});

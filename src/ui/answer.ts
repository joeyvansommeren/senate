// A conversation reads the town, never the clock, the picture or the last conversation.
// The caller keeps the words already heard, as long as its window is open. A saved town needs no new fields.
import { STRANGERS } from '../data/cast';
import { familyName } from '../data/families';
import { CROPS } from '../data/fields';
import { godOf, isTemple } from '../data/gods';
import { textHash } from '../data/hash';
import { CARRIERS, PORTER_UNITS } from '../data/porters';
import { RANKS } from '../data/rank';
import { FOOD_WARNING } from '../data/story';
import {
  BUILDING_NAMES,
  GOOD_NAMES,
  JOB_NAMES,
  MONTH_NAMES,
  PARTNER_NAMES,
  RANK_CARDS,
  VOICES,
  yearName,
} from '../data/text';
import {
  ALSO,
  AT_HOME,
  BY_SEASON,
  CARTERS,
  FACT,
  FULL_STORE,
  GOODBYE,
  OCCUPATION,
  partOf,
  type Speaker,
  STREET_NAMES,
  type Subject,
  type Trouble,
} from '../data/text/answers';
import { WINTER_CARD } from '../data/text/cards';
import { STRANGER_CARD } from '../data/text/gods';
import { firstName } from '../data/text/war';
import { WORKS } from '../data/works';
import { today } from '../sim/calendar';
import { isCoinShort, speaksOfCoin } from '../sim/coin';
import { stillHungry } from '../sim/doorShop';
import { isDrySpring } from '../sim/drought';
import { isHarvest, wantsHands } from '../sim/farms';
import { fireStage, isSmokeNear } from '../sim/fire';
import { riverNow } from '../sim/flood';
import { foodMonths, waitOf } from '../sim/goods';
import { missingNeeds } from '../sim/homes';
import { countWorkers, jobsOf } from '../sim/staff';
import { spaceIn } from '../sim/stores';
import { isHeavyNow } from '../sim/taxes';
import type { Town } from '../sim/town';
import type { Bld, Kind, Walker } from '../sim/types';
import { stopsFor } from '../sim/visits';
import { mournedAt } from '../sim/war/book';
import { isAsked, isAtGate, monthsToRaid, raidOf } from '../sim/war/raids';
import { fetchesWater, templeOfGuest } from '../view/guests';
import { lookOf, memberOf } from '../view/looks';
import { handsFree, handsShort } from './numbers';
import { isBandOut, quietLines, streetNews } from './speech';
import { streetFace, worried } from './streetFaces';

export interface Person {
  speaker: Speaker;
  name: string;
  work: string;
  face: string;
  home?: number;
}
function trade(t: Town, w: Walker, look: string): Speaker {
  const kind = t.bld(w.bld)?.kind;
  switch (w.job) {
    case 'round':
      return kind === 'watch'
        ? 'watch'
        : kind === 'yard'
          ? 'builder'
          : w.carry === 'pottery' || (kind === 'goods' && !w.carry)
            ? 'pots'
            : 'seller';
    case 'resident':
      if (look === 'boy' || look === 'girl') return 'child';
      if (look === 'oldman' || look.toLowerCase().startsWith('oldwoman')) return 'elder';
      return look.startsWith('man') ? 'man' : 'woman';
    case 'cart':
      if (w.show !== undefined) return 'player';
      if (!t.rules.porters || !w.carry || !CARRIERS[w.carry]) return 'driver';
      // A returning load may have been partly refused. The original size in t.loads is not saved.
      if (w.place === undefined && !w.wanted && (w.units ?? 0) <= PORTER_UNITS) return 'carrier';
      return Math.max(w.units ?? 0, w.wanted ?? 0) <= PORTER_UNITS ? 'porter' : 'driver';
    case 'ox':
      return 'driver';
    case 'mover':
      return w.leaves ? 'leaver' : 'newcomer';
    case 'merchant':
    case 'pedlar':
      return w.job;
    case 'hand':
    case 'farmer':
      return 'farmer';
    case 'herder':
      return kind === 'pigs' ? 'pigs' : 'shepherd';
    case 'woodman':
      return 'woodman';
    case 'boat':
      return 'fisher';
    case 'barge':
      return 'boatman';
    case 'master':
      return 'builder';
    case 'stranger':
      return 'pilgrim';
  }
}

// The same family member on a new errand keeps a name. A shop sends its own seller back out.
function identity(t: Town, w: Walker) {
  const b = t.bld(w.bld);
  const god = godOf(b);
  let look = '';
  if (w.job === 'resident') look = fetchesWater(t, w) ? lookOf('resident', w.id) : memberOf(b, w.id);
  if (w.job === 'stranger' && god) look = STRANGERS[god];
  if (w.job === 'round' && b?.kind !== 'watch' && b?.kind !== 'yard')
    look = lookOf(b?.kind === 'goods' ? 'potman' : 'foodman', w.bld);
  let speaker = trade(t, w, look);
  const woman = look.toLowerCase().includes('woman') || ['girl', 'nurse', 'matron'].includes(look);
  let key: string | number = w.id;
  if (w.job === 'resident') key = look;
  if (w.job === 'cart' || w.job === 'round') key = w.bld;
  if (w.job === 'round' && b?.kind === 'marketHall') key = w.beat ?? w.bld;
  const seed = textHash(w.bld, w.job, key);
  const child = woman ? 'girl' : 'boy';
  const who =
    speaker === 'child'
      ? child
      : speaker === 'elder'
        ? woman
          ? 'oldwoman'
          : 'oldman'
        : woman
          ? 'woman'
          : 'man';
  const face = streetFace(seed, who, speaker);
  if (face.startsWith('oldWoman') && w.job === 'resident') speaker = 'elder';
  const work = w.job === 'ox' || w.job === 'hand' ? JOB_NAMES[w.job] : OCCUPATION[speaker];
  return { speaker, seed, woman, face, work, home: w.job === 'resident' && b?.live ? b.id : undefined };
}

// Assign names in walker order, independent of the order of clicks or the camera.
// An introduction lasts until this walker goes home. A crowded street can use a second name.
export function personOf(t: Town, w: Walker, known: ReadonlyMap<number, string> = new Map()): Person {
  const { seed, woman, ...person } = identity(t, w);
  // Who comes to the temple of a god says no name: see data/text/gods.ts.
  if (w.job === 'stranger') return { ...person, name: JOB_NAMES.stranger };
  const old = known.get(w.id);
  if (old) return { ...person, name: old };
  const used = new Set(known.values());
  const choose = (walker: Walker, who: Speaker, start: number, female: boolean) => {
    if (who === 'driver' && walker.job === 'cart') {
      const sender = t.bld(walker.bld);
      const carter =
        sender?.kind === 'family'
          ? 'Dama'
          : sender?.kind === 'granary' && sender === t.state.blds.find((b) => b.kind === 'granary')
            ? 'Philo'
            : undefined;
      if (carter && !used.has(carter)) return carter;
    }
    const names = female ? STREET_NAMES.women : STREET_NAMES.men;
    for (let n = 0; ; n++) {
      const first = names[(start + n) % names.length];
      const extra = Math.floor(n / names.length);
      const name = extra ? `${first} ${names[(start + n + extra) % names.length]}` : first;
      if (!used.has(name)) return name;
    }
  };
  for (const other of t.state.walkers) {
    if (other.id === w.id) break;
    if (known.has(other.id) || other.job === 'stranger') continue;
    const who = identity(t, other);
    used.add(choose(other, who.speaker, who.seed, who.woman));
  }
  return { ...person, name: choose(w, person.speaker, seed, woman) };
}

export interface Thought {
  subject:
    | Subject
    | 'hungry'
    | 'mourning'
    | 'roof'
    | 'repair'
    | 'smoke'
    | 'noWater'
    | 'noShrine'
    | 'stopped'
    | 'news'
    | 'season'
    | 'work'
    | 'journey'
    | 'goodbye';
  says: string;
  fact?: string;
  phrase?: string;
  introduction?: { names: ReadonlyMap<number, string>; id: number };
  page?: 'food' | 'money';
  place?: number;
}

const memories: Record<string, Subject> = {
  hunger: 'oldHunger',
  winter: 'oldHunger',
  river: 'oldFlood',
  greatTemple: 'oldFeast',
  raidLost: 'oldRaid',
  raidWon: 'oldRaid',
  raidPaid: 'oldRaid',
  raidTalk: 'oldRaid',
  seaLost: 'oldRaid',
  seaWon: 'oldRaid',
  seaTalk: 'oldRaid',
  vicus: 'oldRank',
  forum: 'oldRank',
  praefectura: 'oldRank',
  municipium: 'oldRank',
};

/** Great works into which the whole town goes. Nobody speaks of the doors of a sundial. */
const HAVE_DOORS: Kind[] = ['colosseum', 'greatCircus', 'amphitheatre', 'circus', 'greatTemple', 'library'];

/** An old farm has one crop. A farmhouse can have several fields and several cutting months. */
function grainReady(t: Town, month: number) {
  const farm = isHarvest(month) && t.state.blds.find((b) => b.kind === 'farm' && wantsHands(b));
  if (farm) return farm;
  const field = Object.values(t.state.freePlay?.fields ?? {}).find(
    (f) =>
      f.farm &&
      !f.cut &&
      f.grown > 0 &&
      CROPS[f.crop].good === 'grain' &&
      CROPS[f.crop].reaps.includes(month),
  );
  return field && t.bld(field.farm);
}

// The card already keeps a map of introductions for each town. Only remember() commits a
// new opening. Painting a card or asking for possible lines cannot spend one.
interface Opening {
  id: number;
  first: string;
  memory: boolean;
}
const streets = new WeakMap<ReadonlyMap<number, string>, Opening[]>();
const sentence = (line: string) => line.split(/[.?]/, 1)[0];
function available(recent: readonly Opening[], line: string) {
  const first = sentence(line);
  return (
    !recent.slice(-5).some((one) => one.first === first) &&
    recent.filter((one) => one.first === first).length < 2
  );
}

function rotate(lines: readonly string[], seed: number) {
  const at = seed % lines.length;
  return [...lines.slice(at), ...lines.slice(0, at)];
}

/** Return only things this person could say now. Earlier groups take precedence over later ones. */
export function thoughts(
  t: Town,
  w: Walker,
  person = personOf(t, w),
  recent: readonly Opening[] = [],
  heard: ReadonlySet<number> = new Set(),
): Thought[] {
  const { speaker, name } = person;
  const part = partOf(speaker);
  const { month, year, season } = today(t);
  const { blds, freePlay: book, walkers } = t.state;
  const b = t.bld(w.bld);
  const home = t.bld(person.home);
  const out: Thought[] = [];
  // Keep the first line chosen for this person through later clicks and refreshes.
  const firstLine = (subject: keyof typeof ALSO, own: readonly string[]) => {
    const seed = textHash(w.id, subject);
    const preferred = rotate(own, seed);
    if (!recent.length && !heard.size) return preferred[0];
    const candidates = [...preferred, ...rotate(ALSO[subject], seed)];
    return (
      candidates.find((line) => heard.has(textHash(line))) ??
      preferred.find((line) => available(recent, line)) ??
      candidates.find((line) => !recent.some((one) => one.first === sentence(line))) ??
      candidates.find((line) => available(recent, line)) ??
      candidates[0]
    );
  };
  const add = (
    subject: Thought['subject'],
    line: string | readonly string[] | undefined,
    fact?: string,
    place?: Bld,
    lost?: string,
  ) => {
    if (!line) return;
    const lines = typeof line === 'string' ? [line] : line;
    const start =
      subject === 'work' || subject === 'mourning' ? textHash(w.id, year, subject) % lines.length : 0;
    const page = subject === 'short' ? 'food' : subject === 'debt' ? 'money' : undefined;
    for (let i = 0; i < lines.length; i++) {
      const phrase = lines[(start + i) % lines.length];
      out.push({
        subject,
        says: lost ? phrase.replace('{name}', lost) : phrase,
        phrase,
        fact,
        page,
        place: place?.id,
      });
    }
  };
  const town = (subject: Subject, fact: string, place?: Bld) => {
    const line = part[subject];
    if (Array.isArray(line)) {
      // Two or three alternative first lines, then one or two quieter replies.
      const count = Math.ceil(line.length / 2);
      const first = firstLine(subject as Trouble, line.slice(0, count));
      add(subject, [first, ...line.slice(count)], fact, place);
    } else if (line && (subject === 'mint' || subject === 'debt')) {
      add(subject, firstLine(subject, [line]), fact, place);
    } else add(subject, line, fact, place);
  };
  const roof = t.bld(book?.fire?.id);
  const burning = roof && fireStage(t, roof) === 'burning' ? roof : undefined;
  // The street notices immediate danger before ordinary interruptions at home or at work.
  if (burning) {
    const family = burning.family === undefined ? undefined : familyName(burning.family);
    town(
      'fire',
      burning.kind === 'plot' ? FACT.homeFire(family) : FACT.fire(BUILDING_NAMES[burning.kind]),
      burning,
    );
  }
  const raid = raidOf(t);
  if (raid) {
    const due = isAtGate(t, raid)
      ? FACT.raidHere
      : FACT.raid(MONTH_NAMES[(month - 1 + monthsToRaid(t, raid)) % 12]);
    town('raid', due, isAsked(t, raid) ? t.bld(raid.aim) : undefined);
    if (home && speaker !== 'child' && isBandOut(t))
      add(
        'raid',
        rotate(raid.answer === 'sail' ? VOICES.shipsOut : VOICES.bandOut, textHash(w.id, 'bandOut')).slice(
          0,
          2,
        ),
        due,
      );
  }
  const hungry = blds.filter(stillHungry);
  if (home && stillHungry(home)) {
    if (speaker === 'man' || speaker === 'woman' || speaker === 'child' || speaker === 'elder') {
      const lines = AT_HOME[speaker];
      add('hungry', [firstLine('hungry', lines.slice(0, -1)), lines[lines.length - 1]], FACT.hungry, home);
    }
    add('hungry', [VOICES.hungry[2], VOICES.hungry[5]], FACT.hungry, home);
  } else if (hungry.length) town('hunger', FACT.hunger(hungry.length), hungry[0]);
  if (riverNow(t) === 'high') town('flood', FACT.flood);
  const food = foodMonths(t);
  if (food < FOOD_WARNING.first) town('short', FACT.short(Math.floor(food)));
  if (home) {
    const loss = mournedAt(t, home.id);
    if (loss) {
      const lost = firstName(loss);
      const lines = speaker === 'child' ? AT_HOME.childMourns : [...VOICES.mourns, ...ALSO.mourning];
      add('mourning', lines, FACT.mourning(lost), home, lost);
    }
    if (isSmokeNear(t, home) && !burning) add('smoke', AT_HOME.smoke, FACT.smoke, roof);
    if (home.site && home.risen !== undefined) add('roof', AT_HOME.roof, FACT.roof, home);
    if (home.at.water === undefined)
      add('noWater', [firstLine('noWater', [AT_HOME.water[0]]), AT_HOME.water[1]], FACT.noWater, home);
  }
  const destination = t.bld(w.place);
  if (
    w.job === 'cart' &&
    (speaker === 'porter' || speaker === 'driver') &&
    w.units &&
    w.carry &&
    destination &&
    !spaceIn(t, destination, w.carry)
  )
    add(
      'stopped',
      FULL_STORE[speaker],
      FACT.full(BUILDING_NAMES[destination.kind], GOOD_NAMES[w.carry]),
      destination,
    );
  const workplace =
    part.stopped && b && b.kind !== 'plot' && w.job !== 'hand' && w.job !== 'master' ? b : undefined;
  if (workplace && workplace !== burning) {
    const wait = waitOf(t, workplace);
    if (wait.why !== 'works' && wait.why !== 'enough' && wait.why !== 'rest')
      add('stopped', part.stopped, wait.text, workplace);
  }

  const homes = blds.filter((b) => b.live && b.kind === 'plot');
  const dry = homes.filter((b) => b.at.water === undefined);
  if (dry.length) town('water', FACT.water(dry.length), dry[0]);
  if (isDrySpring(t)) town('drought', FACT.drought);
  // Good news is soon over, and a street that is short of hands is so for months.
  const rank = book?.rank ?? 0;
  const title = RANKS[rank - 1]?.id;
  const last = book?.annals?.at(-1);
  if (title && (rank > (book?.rankSeen ?? rank) || (last?.line === title && last.year === year - 1)))
    town('rank', FACT.rank(RANK_CARDS[title].roman));
  const opening = blds.find(
    (b) =>
      ((b.kind === 'baths' || (b.kind === 'temple' && b.work?.done === WORKS.temple.length)) &&
        book?.opened?.[b.kind] === year &&
        !b.site) ||
      // A great work knows the month in which its doors opened.
      (HAVE_DOORS.includes(b.kind) && b.work?.ready !== undefined && t.month() - b.work.ready < month),
  );
  if (opening) town('opening', FACT.opening(BUILDING_NAMES[opening.kind]), opening);
  const guest = walkers.find(
    (w) => w.job === 'resident' && w.stays !== undefined && isTemple(t.bld(w.place ?? w.feastAt)?.kind),
  );
  const feast = guest && templeOfGuest(t, guest);
  if (feast) town('feast', FACT.feast(BUILDING_NAMES[feast.kind]), feast);
  const farm = grainReady(t, month);
  if (farm) town('harvest', FACT.harvest, farm);
  if (speaksOfCoin(t, 'struck')) town('mint', FACT.mint);

  // The small troubles, and those that last for months: below the good news of this year.
  if (home) {
    const needs = missingNeeds(t, home, home.q);
    if (needs.includes('repair')) add('repair', AT_HOME.repair, FACT.repair, home);
    if (needs.includes('shrine')) add('noShrine', AT_HOME.shrine, FACT.noShrine, home);
  }
  const hands = handsShort(t);
  if (hands)
    town(
      'hands',
      FACT.hands(hands),
      blds.find((b) => !b.staffed && jobsOf(t, b)),
    );
  const owed = book?.loans?.owe?.left ?? 0;
  if (owed > 0 || t.state.money < 0) town('debt', FACT.debt(owed || Math.ceil(-t.state.money)));
  if (isHeavyNow(t)) town('tax', FACT.tax);
  if (isCoinShort(t)) town('coin', FACT.coin);

  const far = homes.filter((b) => b.at.shrine === undefined);
  if (far.length) town('shrine', FACT.shrine(far.length), far[0]);

  // What everybody at the doors knows. Each of them begins with another line.
  if (home && speaker !== 'child')
    for (const topic of streetNews(t))
      add('news', rotate(VOICES[topic], textHash(w.id, topic)).slice(0, 2), FACT.news[topic]);

  const visitor = stopsFor(t, w);
  if (visitor) add('journey', VOICES[visitor], FACT.visitor[visitor]);
  const winter = w.trip?.stops.find((stop) => stop.winter !== undefined);
  if (winter) add('journey', WINTER_CARD.says.any, FACT.winterGrain, t.bld(winter.place));
  if (w.trip) town('partner', FACT.partner(PARTNER_NAMES[w.trip.partner]));

  // Give the fourth neighbour the annals and the fifth a chance to mention spare hands.
  const position = walkers.findIndex((one) => one.id === w.id);
  const free = handsFree(t);
  if (free >= Math.max(3, countWorkers(t) / 4) && position % 5 === 4) town('idle', FACT.idle(free));

  // The annals are evidence of an event, never evidence that this person was there.
  const mayRecall = position < 0 || (position % 5 === 3 && !recent.slice(-4).some((one) => one.memory));
  const recalled = new Set<Subject>();
  for (const entry of (book?.annals ?? []).slice().reverse()) {
    const subject = memories[entry.line];
    if (!mayRecall || !subject || year - entry.year < 2 || recalled.has(subject)) continue;
    recalled.add(subject);
    town(subject, FACT.memory(subject, yearName(entry.year)));
  }
  if (w.job === 'boat' && w.left === 1)
    add('journey', w.units ? VOICES.boatFull[3] : VOICES.boatEmpty[5], w.units ? FACT.catch : FACT.empty, b);
  if (w.job === 'cart' && w.units && w.carry)
    add(
      'journey',
      speaker === 'porter' ? VOICES.porterFull[4] : VOICES.cartFull[5],
      FACT.loaded(GOOD_NAMES[w.carry]),
      b,
    );
  if (w.job === 'farmer' && w.left === 1) add('journey', VOICES.fromRow[0], FACT.field, b);
  const place = home ?? workplace;
  const god = w.job === 'stranger' ? godOf(b) : undefined;
  const fact = god
    ? STRANGER_CARD[god]
    : home?.family !== undefined
      ? FACT.home(familyName(home.family))
      : undefined;
  if (speaker === 'driver' && (name === 'Dama' || name === 'Philo')) {
    add('work', [CARTERS[name], name === 'Dama' ? VOICES.cartEmpty[3] : VOICES.cartFull[4]], fact, place);
  }
  const seasonal = rotate(BY_SEASON[season], textHash(w.id, season));
  if (part[season]) seasonal.unshift(part[season]);
  const seasonFirst = textHash(w.id, year, 'season') % 2 === 0;
  // He prays for the town in its troubles. Of himself he only says what nobody understands until later.
  if (god) {
    add('work', VOICES.godStranger, fact);
    return out;
  }
  if (seasonFirst) add('season', seasonal.shift());
  add('work', part.work, fact, place);
  add('season', seasonal);
  // What his trade or his home gives him to say, when he said everything else.
  for (const line of quietLines(t, w)) add('work', line, fact, place);
  return out;
}

/** What one can see on a face. */
const WORRIES = new Set<Thought['subject']>([
  'hungry',
  'hunger',
  'short',
  'mourning',
  'fire',
  'smoke',
  'roof',
  'flood',
  'raid',
  'drought',
  'noWater',
  'water',
]);

const URGENT = new Set<Thought['subject']>(['fire', 'raid', 'hungry', 'hunger', 'flood', 'short']);

/** Nobody says goodbye with this on his mind. */
const GRIEF = new Set<Thought['subject']>(['mourning', 'smoke', 'roof']);

// The name in a mourning line belongs to the family, not to the wording.
export function lineId(one: Thought) {
  return textHash(one.phrase ?? one.says);
}

/** Sets keep insertion order. Moving a line to the end makes the first one the least recently heard. */
export function remember(lines: Set<number>, one: Thought) {
  const id = lineId(one);
  lines.delete(id);
  lines.add(id);
  if (one.introduction) {
    const { names, id } = one.introduction;
    const recent = streets.get(names) ?? [];
    if (recent.at(-1)?.id === id) return;
    recent.push({ id, first: sentence(one.phrase ?? one.says), memory: one.subject.startsWith('old') });
    if (recent.length > 19) recent.shift();
    streets.set(names, recent);
  }
}

export function answer(
  t: Town,
  w: Walker,
  heard: ReadonlySet<number>,
  current?: string,
  options: { names?: ReadonlyMap<number, string>; mourning?: ReadonlySet<number>; turn?: number } = {},
) {
  const person = personOf(t, w, options.names);
  const introductions = !current && !options.turn ? options.names : undefined;
  // What he said himself takes nothing away from him: his own lines come back in their own order.
  const recent = introductions ? (streets.get(introductions) ?? []).filter((one) => one.id !== w.id) : [];
  const all = thoughts(t, w, person, recent, heard);
  const first = all[0].subject;
  // Do not change the subject while the street is still in danger.
  const choices = URGENT.has(first) ? all.filter((one) => one.subject === first) : all;
  // A name alone should not let the next family repeat a phrase. Once all have
  // been heard, start with the oldest one which this person has not said yet.
  const mourns = choices.filter((one) => one.subject === 'mourning' && !heard.has(lineId(one)));
  const mourning = options.mourning;
  let thought = choices.find((one) => one.says === current);
  const stays = URGENT.has(first) || all.some((one) => GRIEF.has(one.subject));
  if (!stays && options.turn !== undefined && options.turn % 6 === 5)
    thought = { subject: 'goodbye', says: GOODBYE[person.speaker] };
  if (!thought && first === 'mourning' && mourning && mourns.length) {
    thought = mourns.find((one) => !mourning.has(lineId(one)));
    if (!thought) {
      const oldest = [...mourning].find((id) => mourns.some((one) => lineId(one) === id));
      thought = mourns.find((one) => lineId(one) === oldest);
    }
  }
  thought ??= choices.find((one) => !heard.has(lineId(one)));
  if (!thought) {
    const oldest = [...heard].find((id) => choices.some((one) => lineId(one) === id));
    thought = choices.find((one) => lineId(one) === oldest) ?? choices[0];
  }
  if (introductions) {
    if (!available(recent, thought.phrase ?? thought.says)) {
      // A family that mourns says so, also when a neighbour has just used the same words.
      const others = mourns.length ? mourns : choices;
      const fresh =
        others.find((one) => !recent.some((last) => last.first === sentence(one.phrase ?? one.says))) ??
        others.find((one) => available(recent, one.phrase ?? one.says));
      if (fresh) thought = fresh;
    }
    thought = { ...thought, introduction: { names: introductions, id: w.id } };
  }
  if (WORRIES.has(thought.subject) || person.speaker === 'leaver') person.face = worried(person.face);
  return { person, thought };
}

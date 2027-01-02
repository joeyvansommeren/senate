// The card that opens with a right click: who or what this is, and what it says now. The panel of the left click is for
// managing, and the card is for meeting. It stands beside the thing, which goes on with its life.

import { RETURN } from '../data/episodes/four';
import { familyOf } from '../data/families';
import { isGreat } from '../data/greatWorks';
import { PEOPLE_PER_FLOOR } from '../data/homes';
import {
  BUILDING_NAMES,
  CARD_WORDS,
  CLOSE,
  COUNCIL_NAMES,
  CROSSING_NAMES,
  FAMILY_LINES,
  GUIDE_WORDS,
  HOME,
  PIECE_NAMES,
  THING_NAMES,
  WATER_LINE,
} from '../data/text';
import {
  BUILDING_CARDS,
  buildingCard,
  type CardMoment,
  type CardText,
  type CardThing,
  CROSSING_CARDS,
  GATE_CARDS,
  PIECE_CARDS,
  SCENARIO_GATES,
  THING_CARDS,
  tertiasFountain,
  WEATHER_CARDS,
} from '../data/text/cards';
import { HOUSE_VOICES, HOUSE_WHO } from '../data/text/elite';
import { GREAT_FOR } from '../data/text/greatWorks';
import { PLATE } from '../data/text/plate';
import { FACT } from '../data/text/screen';
import { GROVE_TOOL } from '../data/text/vines';
import { WALL_CARDS } from '../data/text/wallCards';
import { WALL_NAMES } from '../data/text/war';
import { WHARF_CARD } from '../data/text/waterCards';
import { piecesOf } from '../sim/beautyLayout';
import { crossingsOf } from '../sim/crossingLine';
import { tileAt } from '../sim/ground';
import { groveAt, yearsOf } from '../sim/groves';
import { ruinsOf } from '../sim/ruins';
import { isWharf } from '../sim/shoreSide';
import type { Town } from '../sim/town';
import type { Bld } from '../sim/types';
import { wallsOf } from '../sim/war/wallLine';
import { glideTo, type Point, type Rect } from '../view/camera';
import { landOf } from '../view/lands';
import { hiders, isBuildable, isSame, type Met, metAt, onScreen, placeOf } from '../view/meet';
import { drawPortrait, renewPortrait } from '../view/portrait';
import type { Person, Thought } from './answer';
import { nameOfBuilding } from './buildingName';
import {
  lineOf,
  momentOfBuilding,
  momentOfCrossing,
  momentOfPiece,
  momentOfWall,
  momentsNow,
  momentsOfCard,
  momentsOfPlot,
  weatherCardAt,
} from './cardSays';
import { $, blurInside, html, onAction, paint } from './dom';
import { houseTitle } from './elite';
import { faceSvg } from './faces';
import { ruinNote } from './fire';
import { game, redrawMarks, storage } from './game';
import { groundFacts, rockFacts } from './groundFacts';
import { cardTopic, helpButton } from './handbook/topics';
import { homeTitle } from './home';
import { svg } from './icons';
import { closeInfo, hasInfo, showInfo, walkWith } from './info';
import { oreFacts } from './iron';
import { closeLedger, isLedgerOpen, openPage, pageFor } from './ledger';
import { freeRoom, showPlace } from './look';
import { isOpen as isScreenOpen } from './screens';
import { homeSays, tentsSay } from './speech';
import { hear } from './talk';
import { closeFind, hasTool, isFinding } from './tools';

interface Card {
  topic: string;
  met: Met;
  name: string;
  person?: Person;
  place?: number;
  page?: Thought['page'];
  /** What it is for: only a great work says it apart. */
  purpose?: string;
  about?: string;
  /** Who says it, if it is not the thing itself. */
  who?: string;
  says: string;
  truth?: string;
  /** What a place offers, row by row. */
  facts?: [name: string, value: string][];
  buttons: (keyof typeof BUTTONS)[];
  /** Counts the lines, so that a new one comes in softly. */
  turn: number;
}
let card: Card | null = null;
export const hasCard = () => !!card;
export const cardSubject = () => card?.met;
export const isMet = (id?: number) => card?.met.is !== 'thing' && card?.met.id === id;

const BUTTONS = {
  home: CARD_WORDS.home,
  round: CARD_WORDS.round,
  panel: CARD_WORDS.panel,
};

// ---------- what it tells ----------
type Words = Pick<
  Card,
  'name' | 'person' | 'place' | 'page' | 'purpose' | 'about' | 'who' | 'says' | 'truth' | 'facts' | 'buttons'
> & {
  topic?: string;
};
/** The words of the file, with the line that fits now. */
function told(
  text: CardText | undefined,
  key: string,
  moments: CardMoment[],
  rest: Pick<Words, 'name' | 'buttons'>,
): Words | undefined {
  if (!text) return undefined;
  const { about, who, truth } = text;
  return { about, who, truth, says: lineOf(text, key, moments), ...rest };
}
const walkerOf = (id: number) => game.town.state.walkers.find((w) => w.id === id);
/** Undefined for something without a card. Then a right click does nothing there. "turn" counts the lines of this meeting. */
function wordsOf(met: Met, turn: number): Words | undefined {
  const { town } = game;
  switch (met.is) {
    case 'person':
      return wordsOfPerson(met.id, turn);
    case 'building': {
      const b = town.bld(met.id);
      if (!b) return undefined;
      if (b.kind === 'plot') return wordsOfPlot(b, turn);
      if (b.kind === 'elite') return wordsOfHouse(b, turn);
      const buttons: Words['buttons'] = b.beats.length ? ['round', 'panel'] : ['panel'];
      const moments = momentsOfCard(town, b);
      const book = town.state.freePlay?.scenario;
      if (b.kind === 'fountain' && book?.id === RETURN && book.state === 'open')
        return told(tertiasFountain(book.answers), book.id, moments, {
          name: BUILDING_NAMES.fountain,
          buttons,
        });
      const isRiver = isWharf(town, b);
      const words = told(
        isRiver ? WHARF_CARD : buildingCard(b.kind, book?.id),
        isRiver ? 'wharf' : b.kind,
        moments,
        {
          name: nameOfBuilding(town, b),
          buttons,
        },
      );
      return words && isGreat(b.kind) ? { ...words, purpose: GREAT_FOR[b.kind] } : words;
    }
    case 'ruin': {
      const ruin = ruinsOf(town).find(({ id }) => id === met.id);
      if (!ruin) return undefined;
      const [name, ...about] = ruinNote(ruin).split('. ');
      // Beside the ruin of a workplace nobody sleeps, and nobody speaks.
      const says = ruin.floors ? tentsSay(ruin) : '';
      return { name, about: about.join('. '), says, buttons: ['panel'] };
    }
    case 'piece': {
      const piece = piecesOf(town).find(({ id }) => id === met.id);
      if (!piece) return undefined;
      const { kind } = piece;
      const moments = momentsNow(town, momentOfPiece(town, piece));
      const words = told(PIECE_CARDS[kind], kind, moments, { name: PIECE_NAMES[kind], buttons: ['panel'] });
      const gift = town.state.freePlay?.bench;
      if (words && gift?.placed?.id === piece.id) words.about = PLATE.gift(gift.family);
      return words;
    }
    case 'wall': {
      const wall = wallsOf(town).find(({ id }) => id === met.id);
      if (!wall) return undefined;
      const { kind } = wall;
      return told(WALL_CARDS[kind], `wall-${kind}`, momentsNow(town, momentOfWall(town, wall)), {
        name: WALL_NAMES[kind],
        buttons: ['panel'],
      });
    }
    case 'crossing': {
      const crossing = crossingsOf(town).find(({ id }) => id === met.id);
      if (!crossing) return undefined;
      const { kind } = crossing;
      const moments = momentsNow(town, momentOfCrossing(town, crossing));
      return told(CROSSING_CARDS[kind], kind, moments, { name: CROSSING_NAMES[kind], buttons: ['panel'] });
    }
    case 'thing': {
      const { what, tile, member } = met;
      const ownName = what === 'gate' ? town.state.freePlay?.names?.town : undefined;
      const name = member
        ? CARD_WORDS.stoneOf(COUNCIL_NAMES[member].name)
        : ownName
          ? CARD_WORDS.gateOf(ownName)
          : thingName(town, what);
      const book = town.state.freePlay?.scenario;
      if (what === 'gate' && book?.state === 'open' && SCENARIO_GATES[book.id])
        return told(SCENARIO_GATES[book.id], book.id, momentsNow(town), { name, buttons: [] });
      const gate = what === 'gate' ? GATE_CARDS[town.map.key] : undefined;
      const topic = weatherCardAt(town, what, tile);
      const text = topic && WEATHER_CARDS[topic];
      const key = topic ? `weather:${topic}` : gate ? town.map.key : what;
      const words = told(text ?? gate ?? cardOfThing(town, what), key, momentsNow(town), {
        name: text?.name ?? name,
        buttons: [],
      });
      if (words && topic) words.topic = topic;
      if (words && topic === 'river' && book) words.about = WATER_LINE.ground;
      const grove = tile === undefined ? undefined : groveAt(town, tile);
      // His own tree says its age first.
      if (words && grove) words.about = `${GROVE_TOOL.age(grove.plant, yearsOf(town, tile!))} ${words.about}`;
      if (words && tile !== undefined && (what === 'rockField' || what === 'pit'))
        return { ...words, facts: rockFacts(town, tile) };
      if (words && tile !== undefined && what === 'ironOre') return { ...words, facts: oreFacts(tile) };
      const isGround = tile !== undefined && ['ground', 'hill', 'meadow'].includes(what);
      return words && isGround && isBuildable(town, tile)
        ? { ...words, facts: groundFacts(town, tile, hasTool) }
        : words;
    }
  }
}
function wordsOfPerson(id: number, turn: number, current?: string): Words | undefined {
  const said = hear(id, turn, current);
  if (!said) return;
  const { w, person, thought } = said;
  return {
    name: person.name,
    person,
    says: thought.says,
    truth: thought.fact,
    place: thought.place,
    page: thought.page,
    buttons:
      thought.subject === 'season' || thought.subject === 'work'
        ? person.home !== undefined
          ? ['home']
          : w.beat !== undefined
            ? ['round']
            : []
        : [],
  };
}

function conversation({ person, name, says, truth, place, page, topic, buttons }: Card) {
  if (!person) return '';
  const show = game.town.bld(place) || (page && pageFor(page));
  return html(
    `<div aria-hidden="true">${faceSvg(person.face, name, 112)}</div>`,
    `<div aria-live="polite" aria-atomic="true"><h1 id="card-name">${name} <span>· ${person.work}</span></h1>`,
    `<blockquote id="card-quote">“${says}”</blockquote></div>`,
    '<footer>',
    truth && `<span>${truth}</span>`,
    `<button class="flat" data-do="card-walk">${CARD_WORDS.walk}</button>`,
    buttons.length
      ? `<button data-do="card-${buttons[0]}">${BUTTONS[buttons[0]]}</button>`
      : show && `<button data-do="card-show">${GUIDE_WORDS.show}</button>`,
    '</footer>',
    helpButton(topic),
    `<button class="flat icon close" data-do="close-card" aria-label="${CLOSE}">${svg('close')}</button>`,
  );
}
/** Lygdus has every second word. Between them the others of the house speak in turn. */
function wordsOfHouse(b: Bld, turn: number): Words | undefined {
  const { town } = game;
  const own = momentOfBuilding(town, b);
  const words = told(BUILDING_CARDS.elite, 'elite', momentsNow(town, own), {
    name: houseTitle(b),
    buttons: ['panel'],
  });
  if (!words) return undefined;
  if (own && own in HOUSE_WHO) return { ...words, who: HOUSE_WHO[own as keyof typeof HOUSE_WHO] };
  if (own !== 'works' || turn % 2) return words;
  const { who, says } = HOUSE_VOICES[(turn / 2) % HOUSE_VOICES.length];
  return { ...words, who, says: lineOf({ about: '', says: { any: says } }, `elite ${who}`, ['any']) };
}
/** The family speaks first, about what is on its mind. Then the neighbour opposite has a word. */
function wordsOfPlot(home: Bld, turn: number): Words | undefined {
  const { town } = game;
  const moments = momentsOfPlot(town, home);
  const rest = { name: homeTitle(home), buttons: ['panel'] as Words['buttons'] };
  const text = BUILDING_CARDS.plot;
  if (!home.live) return told(text, 'plot', moments, rest);
  const family = familyOf(home);
  const about =
    family === undefined
      ? HOME.size(home.floors, home.floors * PEOPLE_PER_FLOOR)
      : FAMILY_LINES[family % FAMILY_LINES.length];
  // While it burns nobody is inside, and while the roof is off only the family has something to say.
  const isOutside = moments.includes('burns');
  const isNeighbour = !!text && !home.site && (turn % 2 === 1 || isOutside);
  return isNeighbour
    ? { ...told(text, 'plot', moments, rest)!, about }
    : { ...rest, about, says: homeSays(town, home) };
}

/** A land outside Italy brings the cards of its own trees and animals. */
const cardOfThing = (t: Town, what: CardThing) => THING_CARDS[what] ?? landOf(t.map)?.cards[what];
const thingName = (t: Town, what: CardThing) =>
  THING_NAMES[what as keyof typeof THING_NAMES] ?? landOf(t.map)?.names[what];

/** Is there a card for it? Nobody counts this as a question. */
function hasWords(met: Met): boolean {
  const { town } = game;
  if (met.is === 'person') return true;
  if (met.is === 'thing') return !!cardOfThing(town, met.what);
  if (met.is === 'ruin') return ruinsOf(town).some(({ id }) => id === met.id);
  if (met.is === 'building') {
    const b = town.bld(met.id);
    return !!b && (b.live || b.kind in BUILDING_CARDS);
  }
  if (met.is === 'wall') return wallsOf(town).some(({ id }) => id === met.id);
  const [list, cards] =
    met.is === 'piece' ? [piecesOf(town), PIECE_CARDS] : [crossingsOf(town), CROSSING_CARDS];
  return list.some(({ id, kind }) => id === met.id && kind in cards);
}

// ---------- it opens, changes and closes ----------
const KNOWS_CARDS = 'knows-cards';
/** Opens the card of this thing, or gives its next line if it is open already. False if it has none. */
function meet(met: Met): boolean {
  const isAgain = !!card && isSame(card.met, met);
  const turn = isAgain ? card!.turn + 1 : 0;
  const words = wordsOf(met, turn);
  if (!words) return false;
  storage.set(KNOWS_CARDS, 'yes');
  if (hasInfo()) closeInfo();
  closeLedger();
  if (isFinding()) closeFind();
  const wasOpen = !!card;
  // In its next line the thing does not introduce itself again: only what it says changes.
  card = { ...words, met, turn, topic: words.topic ?? cardTopic(met) };
  if (!isAgain) {
    $('card').scrollTop = 0;
    renewPortrait();
    spot = undefined;
  }
  refreshCard();
  if (!wasOpen || met.is === 'person') $('card').focus({ preventScroll: true });
  return true;
}
/** A right click. On a place without a card it closes the one that is open. */
export function meetAt(screenX: number, screenY: number) {
  const met = metAt(game.view, game.town, screenX, screenY, hasWords);
  if (!met || !meet(met)) closeCard();
}
/** The key: the chosen thing, or else what lies under the pointer. */
export function meetChosen(mouse?: { x: number; y: number }) {
  const { walker, bld, crossing, wall, piece, ruin } = game.view.chosen;
  const ways: [Exclude<Met['is'], 'thing'>, number | undefined][] = [
    // He may be home by now, and then his house answers.
    ['person', walkerOf(walker ?? -1)?.id],
    ['ruin', ruin],
    ['building', bld],
    ['piece', piece],
    ['crossing', crossing],
    ['wall', wall],
  ];
  const [is, id] = ways.find(([, one]) => one !== undefined) ?? [];
  if (is && id !== undefined) meet({ is, id });
  else if (card && !mouse) meet(card.met);
  else if (mouse) meetAt(mouse.x, mouse.y);
}
export function closeCard() {
  if (!card) return;
  card = null;
  const box = $('card');
  blurInside(box);
  box.classList.remove('open');
  $('speaker-mark').hidden = true;
  for (const name of WAITING) $(name).classList.remove('behind');
}

/** Four times a second, and at once when something changed. */
export function refreshCard() {
  if (!card || isScreenOpen('handbook')) return;
  // Only one of them is open at a time, and with a tool in the hand nobody talks.
  if (game.tool !== 'hand' || hasInfo() || isLedgerOpen() || isScreenOpen()) {
    closeCard();
    return;
  }
  const box = $('card');
  const talking = card.met.is === 'person';
  box.classList.toggle('talking', talking);
  if (!talking) $('speaker-mark').hidden = true;
  if (card.met.is === 'person') {
    // The street keeps moving. Do not spend a new line on a refresh while the old one is true.
    const now = wordsOfPerson(card.met.id, card.turn, card.says);
    if (!now) return closeCard();
    Object.assign(card, now);
    box.setAttribute('aria-describedby', 'card-quote');
  } else box.removeAttribute('aria-describedby');
  const { name, purpose, about, who, says, truth, facts, turn, buttons } = card;
  paint(
    $('card-words'),
    `${
      talking
        ? conversation(card)
        : html(
            `<header><h1 id="card-name">${name}</h1>${purpose ? `<p><b>${purpose}</b></p>` : ''}${about ? `<p>${about}</p>` : ''}</header>`,
            facts &&
              `<dl>${facts.map(([row, value]) => `<div><dt>${row}</dt><dd>${value}</dd></div>`).join('')}</dl>`,
            says &&
              `<blockquote data-key="${turn} ${name}" aria-live="polite">${who ? `<small>${who}</small>` : ''}${says}</blockquote>`,
            truth && `<p class="truth">${truth}</p>`,
            buttons.length > 0 &&
              `<footer>${buttons.map((one) => `<button data-do="card-${one}">${BUTTONS[one]}</button>`).join('')}</footer>`,
            helpButton(card.topic),
            `<button class="flat icon close" data-do="close-card" aria-label="${CLOSE}">${svg('close')}</button>`,
          )
    }<button class="flat back" data-do="close-card">${FACT.back}</button>`,
  );
  placeCard();
  const { classList } = $('card');
  if (classList.contains('open')) return;
  // It comes in at its place, and not from where the last one stood.
  $('card').getBoundingClientRect();
  classList.add('open');
}

// ---------- where it stands ----------
/** Pixels between the card and the thing, and between the card and the edge of the window. */
const GAP = 18;
const EDGE = 12;
/** These panels it would rather not cover. */
const PANELS = ['guide', 'notice', 'small'];
/** What the player asked for goes first. What the game says by itself waits behind it, and comes back unread. */
const WAITING = ['guide', 'notice'];
function hideBehind(card: Rect) {
  for (const name of WAITING) {
    const box = $(name);
    const behind = shared(card, box.getBoundingClientRect()) > 0;
    if (behind && !box.classList.contains('behind')) blurInside(box);
    box.classList.toggle('behind', behind);
  }
}
export const isNoticeBehind = () => $('notice').classList.contains('behind');
let spot: Point | undefined;
const shared = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

function markSpeaker(thing: Rect) {
  const pin = $('speaker-mark');
  pin.hidden = false;
  const x = Math.round((thing.left + thing.right) / 2);
  const y = Math.round(thing.top - 4);
  pin.style.translate = `${x}px ${y}px`;
}

function placeCard() {
  const { view, town } = game;
  const place = card && placeOf(view, town, card.met);
  // What is gone needs no room any more.
  if (!place) return;
  const box = $('card');
  const [width, height] = [box.offsetWidth, box.offsetHeight];
  const thing = onScreen(view, place.rect);
  // Upper floors and projecting roofs can be picked above the building's footprint.
  if (card?.met.is === 'building') thing.top -= 32 * view.world.scale.y;
  if (innerWidth <= 1000) {
    if (card?.person) markSpeaker(thing);
    $('card-tail').hidden = true;
    hideBehind($('tools').getBoundingClientRect());
    spot = undefined;
    return;
  }
  const rectAt = ([left, top]: Point): Rect => ({ left, top, right: left + width, bottom: top + height });
  // The bar, the tools and the plans stay free: the next click is often there.
  const { top: roof, right: wall, bottom: floor } = freeRoom();
  if (card?.person) {
    const middle = (thing.left + thing.right) / 2;
    const beside =
      thing.right + GAP + width <= wall - EDGE
        ? thing.right + GAP
        : thing.left - GAP - width >= EDGE
          ? thing.left - GAP - width
          : undefined;
    const left = Math.round(beside ?? Math.max(EDGE, Math.min(wall - width - EDGE, middle - width / 2)));
    const bottom = floor - EDGE - height;
    const above = Math.floor(thing.top - height - 32);
    const below = Math.ceil(thing.bottom + GAP);
    // Keep room for the bronze pin too. At double zoom a tall reply may need the edge of the map.
    const top =
      beside !== undefined
        ? Math.round(Math.max(roof + EDGE, Math.min(bottom, (thing.top + thing.bottom - height) / 2)))
        : below <= bottom || innerHeight - thing.bottom >= thing.top
          ? Math.min(innerHeight - height, below)
          : Math.max(0, above);
    markSpeaker(thing);
    const at = rectAt([left, top]);
    box.style.translate = `${left}px ${top}px`;
    $('card-tail').hidden = true;
    hideBehind(at);
    return;
  }
  const isInside = ([, top]: Point) => top + height <= floor - EDGE;
  if (view.glide && spot) return;
  if (spot && spot[0] + width <= wall && isInside(spot) && !shared(rectAt(spot), thing)) {
    pointTo(rectAt(spot), thing);
    hideBehind(rectAt(spot));
    return;
  }
  const middle = [(thing.left + thing.right) / 2, (thing.top + thing.bottom) / 2];
  const panels = PANELS.map($)
    .filter((one) => !one.hidden)
    .map((one) => one.getBoundingClientRect());
  const inWindow = ([left, top]: Point): Point => [
    Math.max(EDGE, Math.min(wall - width - EDGE, left)),
    Math.max(roof + EDGE, Math.min(floor - height - EDGE, top)),
  ];
  const across = [middle[0] - width / 2, thing.left, thing.right - width];
  const down = [middle[1] - height / 2, thing.top, thing.bottom - height];
  const ways: Point[] = [
    ...down.map((top): Point => [thing.right + GAP, top]),
    ...down.map((top): Point => [thing.left - GAP - width, top]),
    ...across.map((left): Point => [left, thing.bottom + GAP]),
    ...across.map((left): Point => [left, thing.top - GAP - height]),
  ];
  /** The thing itself counts most, then the panels, and then the way that the eye has to go. */
  const cost = (at: Point) => {
    const rect = rectAt(at);
    const covered = panels.reduce((sum, panel) => sum + shared(rect, panel), 0);
    const far = Math.hypot(at[0] + width / 2 - middle[0], at[1] + height / 2 - middle[1]);
    return shared(rect, thing) * 1000 + covered * 4 + far;
  };
  const [best] = ways.map(inWindow).sort((a, b) => cost(a) - cost(b));
  // In a small window a large thing in the middle leaves no room: then the map goes a little aside.
  const isRight = best[0] + width / 2 > middle[0];
  const half = (thing.right - thing.left) / 2;
  const away = isRight ? best[0] - GAP - half : best[0] + width + GAP + half;
  if (shared(rectAt(best), thing) && !view.follow) {
    const [px, py] = [(place.rect.left + place.rect.right) / 2, (place.rect.top + place.rect.bottom) / 2];
    glideTo(view, town, [px, py], [away, py * view.world.scale.y + view.world.y]);
  }
  spot = best;
  box.style.translate = `${Math.round(best[0])}px ${Math.round(best[1])}px`;
  pointTo(rectAt(best), thing);
  hideBehind(rectAt(best));
}

/** The small corner at the edge of the card that points to the thing, as long as the two stand beside each other. */
const CORNER = 26;
function pointTo(box: Rect, thing: Rect) {
  const tail = $('card-tail');
  const [x, y] = [(thing.left + thing.right) / 2, (thing.top + thing.bottom) / 2];
  const between = (n: number, from: number, to: number) => Math.max(from, Math.min(to, n));
  const isBeside = thing.right <= box.left || thing.left >= box.right;
  const [left, top] = isBeside
    ? [x < box.left ? 0 : box.right - box.left, between(y - box.top, CORNER, box.bottom - box.top - CORNER)]
    : [between(x - box.left, CORNER, box.right - box.left - CORNER), y < box.top ? 0 : box.bottom - box.top];
  tail.hidden = shared(box, thing) > 0;
  Object.assign(tail.style, { left: `${left}px`, top: `${top}px` });
}

// ---------- its picture ----------
/** How many times larger than on the map. People are small, and a store is large. */
function nearOf({ left, right }: Rect) {
  const wide = right - left;
  // A home of two tiles is 160 wide.
  return wide < 40 ? 3 : wide <= 160 ? 2 : 1;
}
/** In each picture of the game, after the town. */
export function drawCard(now: number) {
  if (!card) return;
  const { view, town } = game;
  if (card.person) {
    const target = placeOf(view, town, card.met);
    if (!target) {
      $('speaker-mark').hidden = true;
      return;
    }
    const rect = onScreen(view, target.rect);
    markSpeaker(rect);
    if (shared($('card').getBoundingClientRect(), { ...rect, top: rect.top - 26 })) placeCard();
    return;
  }
  const place = placeOf(view, town, card.met);
  if (!place) return;
  const { left, right, top, bottom } = onScreen(view, place.rect);
  // What the player pushed out of the window keeps its last picture.
  if (right < 0 || bottom < 0 || left > innerWidth || top > innerHeight) return;
  const { met } = card;
  const { face, rect } = place;
  drawPortrait(
    view,
    $('card-picture') as HTMLCanvasElement,
    { face, near: nearOf(rect), without: () => hiders(view, town, met, face) },
    now,
  );
}

/** A click on the card, but not on a button, asks for the next line. A click anywhere else closes it. The map does that
 * itself, because a drag is no click. */
export function wireCard() {
  const box = $('card');
  const goOn = (e: Event) => {
    e.preventDefault();
    if (card && !(e.target as Element).closest('button')) meet(card.met);
  };
  box.addEventListener('keydown', (event) => {
    if (!card?.person || event.target !== box || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    if (!event.repeat) meet(card.met);
  });
  box.addEventListener('click', goOn);
  box.addEventListener('contextmenu', goOn);
  document.addEventListener(
    'pointerdown',
    (e) => {
      const target = e.target as Element;
      if (card && !target.closest('#card, #screen-handbook') && target !== game.view.app.canvas) closeCard();
    },
    true,
  );
}

const goToPanel = (chosen: typeof game.view.chosen) => {
  closeCard();
  game.view.chosen = chosen;
  redrawMarks();
  showInfo();
};
onAction({
  'close-card': closeCard,
  'card-walk': () => {
    if (card?.met.is !== 'person') return;
    const { met, says, turn } = card;
    closeCard();
    walkWith(met.id, says, turn);
  },
  'card-show': () => {
    const previous = card?.place;
    const page = card?.page;
    refreshCard();
    if (previous !== card?.place || page !== card?.page) return;
    if (page) {
      closeCard();
      openPage(page);
      return;
    }
    const place = game.town.bld(previous);
    if (!place) return;
    closeCard();
    showPlace(tileAt(game.town, place.x, place.y));
  },
  'card-panel': () => {
    const met = card?.met;
    if (!met || met.is === 'thing') return;
    const { is, id } = met;
    goToPanel(is === 'building' ? { bld: id } : { [is]: id });
  },
  'card-home': () => {
    const home = card?.person?.home;
    if (home !== undefined && game.town.bld(home)?.live) goToPanel({ bld: home });
  },
  'card-round': () => {
    const met = card?.met;
    if (met?.is === 'person') goToPanel({ beat: walkerOf(met.id)?.beat });
    else if (met?.is === 'building') goToPanel({ beat: game.town.bld(met.id)?.beats[0] });
  },
});

// ---------- how a player finds it ----------
/** True once, for somebody who never opened a card. */
export function wantsLesson(): boolean {
  if (storage.get(KNOWS_CARDS)) return false;
  storage.set(KNOWS_CARDS, 'told');
  return true;
}
export const knowsCards = () => !!storage.get(KNOWS_CARDS);

// "Places": the map of Italy with everything that can be played. A town that is there stands on the land, cut out of its own save.
// Where none stands, stakes show the room for one. The scenarios are letters at their places, and the story is one road with a
// plate for each episode. What he points at gets a small label, and what he chooses opens a sheet beside the map.
import { PACKED_PICTURE_ERROR } from '../boot/pageParts';
import { EPISODE_LIST, episodeOf } from '../data/episodes';
import { FREE_MAPS } from '../data/maps';
import { SAGAS } from '../data/sagas';
import { BOOKS } from '../data/scenarios';
import {
  DISK,
  EPISODE_INVITATIONS,
  FORD,
  MAP_WORDS,
  NO_MAP_WORDS,
  NOT_SAVED,
  PLACES,
  SAVE_PROBLEMS,
  SCENARIO_TITLE,
  TITLE,
} from '../data/text';
import { SAGA_WORDS } from '../data/text/sagas';
import { countPeople } from '../sim/homes';
import { FAMILY, LONGEST_NAME } from '../sim/names';
import { bookOf } from '../sim/scenario';
import type { Town } from '../sim/town';
import { holdArt } from '../view/art';
import { drawItalyLife, LIFE_STEP } from '../view/italyLife';
import { MORNING, paintItaly } from '../view/italyPaint';
import {
  BOARDS,
  CAPTION,
  italyFrame,
  letterPlace,
  type Point,
  SHEET,
  SITES,
  type Site,
  STORY,
} from '../view/italyShape';
import { drawTies } from '../view/italyTies';
import type { LandOrder } from '../view/italyWorker';
import { reducedMotion } from '../view/motion';
import { groundColours } from '../view/season';
import { cutTown, type TownCut } from '../view/townCut';
import { episodeWords } from './ask';
import { askRemove, copyTown, diskSays, forgetDisk, roomFor } from './disk';
import { asText, html, onAction } from './dom';
import { familyNow, forgetFounding, foundingHtml } from './founding';
import { commands, game } from './game';
import { mark } from './icons';
import { takeOver } from './oneWindow';
import { painted } from './paint';
import { pictureFrom } from './pictureWorker';
import { plateSvg } from './plate';
import { isSagaLetter, LETTERS, letterWords } from './sagas';
import {
  endSave,
  type Found,
  freeTowns,
  goesOnAt,
  homeThatWaits,
  lastSave,
  type MainSave,
  plainName,
  plateOf,
  readPlate,
  readSave,
  renameTown,
  sagaSave,
  saveThere,
  scenarioSave,
  usedPlaces,
} from './saves';
import { closeScreen, isOpen, showScreen } from './screens';
import { backHtml, dateOf, look, nameGiven, refreshTitle } from './title';

// ---------- what is there ----------
/** "isNew": he founds one more town where some stand already. */
type Chosen = { place: string; isNew?: true } | { letter: string } | { episode: number };
let chosen: Chosen | undefined;
let found = new Map<MainSave, Found>();
let open: number[] = [];
/** He has no town anywhere yet. Then the story is the one thing that calls him, and all the rest is quiet. */
let isFirst = false;
const MISSING: Found = { town: null, problem: 'missing' };
const at = (name: MainSave) => found.get(name) ?? MISSING;
const problemOf = (one: Found) => (!one.town && one.problem !== 'missing' ? SAVE_PROBLEMS[one.problem] : '');
/** The towns at each place, the last played one first. */
let towns = new Map<string, MainSave[]>();
const townsAt = (key: string) => towns.get(key) ?? [];
/** Those that stand on the land: the last played ones, as many as have room there. Each keeps its spot while he plays another
 * one, so they stand in the order in which they came. */
const standAt = ({ key, spots }: Site) => townsAt(key).slice(0, spots.length).sort();

/** To open a save takes time, and most of them did not change since the last look. */
const known = new Map<MainSave, { text: string; found: Found }>();
function lookOnce(name: MainSave): Found {
  const text = saveThere(name);
  const before = known.get(name);
  if (before?.text === text) return before.found;
  const now = look(name);
  known.set(name, { text, found: now });
  return now;
}
function lookAtAll() {
  towns = new Map(FREE_MAPS.map(({ key }) => [key, freeTowns(key)]));
  const names: MainSave[] = [
    'game',
    ...[...towns.values()].flat(),
    ...BOOKS.map(({ id }) => scenarioSave(id)),
    ...LETTERS.map(({ id }) => scenarioSave(id)),
    ...SAGAS.map(({ id }) => sagaSave(id, true)),
  ];
  found = new Map(names.map((name) => [name, lookOnce(name)]));
  isFirst = !usedPlaces().length;
  open = EPISODE_LIST.filter((play) => {
    if (!play.after) return true;
    const isWon = readPlate(play.after)?.[0];
    // A journey has its own land, so it needs no town from the end before it, and who began it may always go on.
    if ('moments' in play) return isWon || !!found.get(scenarioSave(play.id))?.town;
    return isWon && readSave(endSave(play.after));
  }).map(({ number }) => number);
}

// ---------- the window on the land ----------
const frame = () => italyFrame(innerWidth, innerHeight);

// ---------- the land and its towns ----------
/** The code of italyWorker.ts: see build.ts. */
declare const ITALY_PAINTER: string;
/** The painted land, for a window of this size. */
let land: HTMLCanvasElement | undefined;
/** While the window changes size, finish one drawing before asking for the last size. */
let painting = false;
async function paintLand(): Promise<void> {
  const [width, height] = [frame().width, innerHeight];
  if (land?.width === width && land.height === height) return showLand();
  if (painting) return;
  painting = true;
  const picture = await italyLandscape(width, height).finally(() => {
    painting = false;
  });
  if (width !== frame().width || height !== innerHeight) return paintLand();
  land = picture;
  showLand();
}
export async function italyLandscape(width: number, height: number) {
  const order: LandOrder = { colours: groundColours(MORNING).colours, width, height };
  let pixels: Uint8ClampedArray;
  try {
    pixels = await pictureFrom<Uint8ClampedArray>(ITALY_PAINTER, order);
  } catch {
    pixels = paintItaly(order.colours, width, height).pixels;
  }
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pixels), width, height), 0, 0);
  return canvas;
}
function showLand() {
  const shown = document.querySelector<HTMLCanvasElement>('#screen-places .land');
  if (land && shown) shown.getContext('2d')!.drawImage(land, 0, 0);
}
/** The title gets the land ready while the player reads. */
export const prepareLand = paintLand;
/** The picture of a town belongs to the text of its save: the same text gives the same picture. */
const cuts = new Map<MainSave, { text: string; spot: number; cut?: TownCut }>();
async function cutTowns() {
  for (const site of SITES)
    for (const [spot, name] of standAt(site).entries()) {
      const text = saveThere(name);
      const before = cuts.get(name);
      if (before?.text === text && before.spot === spot) continue;
      const { town } = at(name);
      cuts.set(name, { text, spot });
      if (!town) continue;
      const art = holdArt(town);
      try {
        await art.ready;
        if (cuts.get(name)?.text !== text || cuts.get(name)?.spot !== spot) continue;
        if (!isOpen('places')) return void cuts.delete(name);
        cuts.set(name, { text, spot, cut: cutTown(game.view, town, site, spot) });
      } catch (problem) {
        if (!(problem instanceof Error) || problem.name !== PACKED_PICTURE_ERROR) throw problem;
        // Its board stands there all the same, and the next look tries again.
        cuts.delete(name);
        continue;
      } finally {
        art.letGo();
      }
      commands.refresh();
      showTies();
      // The page stays quick between two of them.
      await new Promise((done) => setTimeout(done, 30));
    }
}
/** The path that goes on from the last house, and the jetty in the lake: over the land, and over the last stones of the street. */
function showTies() {
  const pen = document.querySelector<HTMLCanvasElement>('#screen-places .ties')?.getContext('2d');
  if (!pen) return;
  pen.clearRect(0, 0, pen.canvas.width, pen.canvas.height);
  for (const site of SITES)
    for (const name of standAt(site)) {
      const cut = cuts.get(name)?.cut;
      if (cut) drawTies(pen, frame().corner, cut.ties);
    }
}
let livedAt = 0;
/** What moves over the land. main.ts calls this in each picture while the page is open. */
export function livePlaces(now: number) {
  if (now - livedAt < LIFE_STEP || (livedAt && reducedMotion())) return;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen-places .life');
  if (!canvas) return;
  livedAt = now;
  const smoke = SITES.flatMap(standAt).flatMap((name) => cuts.get(name)?.cut?.chimneys ?? []);
  drawItalyLife(canvas.getContext('2d')!, now, frame().corner, smoke);
}

// ---------- the page ----------
/** With a place he comes to found one more town there. */
export function showPlaces(key?: string) {
  livedAt = 0;
  lookAtAll();
  forgetRow();
  chosen = key ? { place: key, isNew: true } : isFirst ? { episode: 1 } : undefined;
  showScreen({
    id: 'places',
    label: PLACES.name,
    html: pageHtml,
    escape: () => {
      // One step back at a time: from a name to the town, from a new town to the others, and then off the land.
      if (writes) forgetName();
      else if (chosen && 'place' in chosen && chosen.isNew && townsAt(chosen.place).length)
        choose({ place: chosen.place });
      else if (chosen) choose(chosen);
      else closeScreen('places');
    },
    hidesPanels: true,
  });
  if (chosen) onPage(SHEET_BOX)?.focus();
  // The page is there first, and the land a moment later.
  setTimeout(() => {
    paintLand();
    showTies();
    cutTowns();
  }, 0);
}
/** Another window saved something, or this one has another size now. */
export function refreshPlaces() {
  if (!isOpen('places')) return;
  lookAtAll();
  commands.refresh();
  paintLand();
  showTies();
  cutTowns();
}

const isSame = (a: Chosen, b?: Chosen) => JSON.stringify(a) === JSON.stringify(b);
const isPlace = (key: string) => !!chosen && 'place' in chosen && chosen.place === key;
const ageOf = (town: Town) => PLACES.age(Math.floor(town.month() / 12), countPeople(town));
/** The place of something on the screen. */
function placed([x, y]: Point) {
  const [left, top] = frame().corner;
  return `style="left:${x - left}px;top:${y - top}px;--dx:${CAPTION[0] - x}px;--dy:${CAPTION[1] - y}px"`;
}
/** The words under a picture are hidden until somebody points at it, so a screen reader gets them from here. */
const named = (name: string, about: string) => `aria-label="${[name, about].filter(Boolean).join('. ')}"`;
const label = (name: string, about: string) =>
  `<span class="label"><b>${name}</b>${about ? `<span>${about}</span>` : ''}</span>`;

function pageHtml() {
  const { aside, width } = frame();
  return html(
    `<div class="map${isFirst ? ' first' : ''}" style="left:${-aside}px;width:${width}px;transform:translateX(${chosen ? aside : 0}px)">`,
    ...['land', 'ties', 'life'].map(
      (name) => `<canvas class="${name}" width="${width}" height="${innerHeight}"></canvas>`,
    ),
    ...SITES.map(({ key }) => siteHtml(key)),
    storyHtml(),
    '</div>',
    `<header><button data-do="close-screen" data-screen="places">${TITLE.back}</button></header>`,
    sheetHtml(),
  );
}
function siteHtml(key: string) {
  const site = SITES.find((one) => one.key === key)!;
  const { spots, wide, deep } = site;
  const { short } = PLACES.at[key];
  const board = BOARDS[key];
  const all = townsAt(key);
  const only = all.length === 1 ? at(all[0]) : undefined;
  const name = nameGiven(only?.town ?? null) ?? short;
  const about = only?.town
    ? ageOf(only.town)
    : only
      ? problemOf(only)
      : all.length
        ? PLACES.towns(all.length)
        : PLACES.room;
  return html(
    // The board tells about the town, so that its name stands only once: it grows while he points at either of them.
    `<div class="site" data-key="${key}">`,
    ...standAt(site).map((save) => {
      const { town } = at(save);
      const cut = cuts.get(save)?.cut;
      if (!town || !cut) return '';
      const { url, width, height, ties } = cut;
      const own = nameGiven(town) ?? short;
      // Of many towns the board tells only how many there are, so each says its own name.
      return `<button class="on-land town" data-key="${save}" data-do="free-play" data-save="${save}" ${placed(ties.middle)} aria-label="${TITLE.goOnIn(own)}, ${ageOf(town)}"><img src="${url}" width="${width}" height="${height}" alt="">${only ? '' : label(own, ageOf(town))}</button>`;
    }),
    !all.length &&
      `<button class="on-land room" data-key="room" data-do="place" data-place="${key}" aria-label="${short}. ${PLACES.room}" ${placed(spots[0])}>${stakes(wide, deep)}${isFirst ? '' : painted('stake')}</button>`,
    `<button class="board${all.length > 1 ? ' many' : ''}" data-key="board" data-do="place" data-place="${key}" aria-expanded="${isPlace(key)}" ${placed(board)}><b>${name}</b><small>${name === short ? '' : `${short}. `}${about}</small></button>`,
    '</div>',
    ...LETTERS.filter(({ map }) => map === key).map(({ id, name: title }, i) => {
      const state = stateOf(id);
      const { town } = at(saveOf(id));
      const says = state === 'open' ? `${PLACES.letter.open}. ${dateOf(town!)}` : PLACES.letter[state];
      const place = letterPlace(board, i);
      return `<button class="on-land letter ${state}" data-key="letter-${id}" data-do="letter" data-scenario="${id}" aria-expanded="${isSame({ letter: id }, chosen)}" ${named(asText(title), says)} ${placed(place)}>${painted(TABLETS[state], !isFirst)}${label(asText(title), says)}</button>`;
    }),
  );
}
/** Four stakes and a rope around the ground on which a town can stand. */
function stakes(wide: number, deep: number) {
  const [w, h] = [Math.round(wide * 1.1), Math.round(deep * 1.4)];
  const corners: Point[] = [
    [w / 2, 4],
    [w - 4, h / 2],
    [w / 2, h - 4],
    [4, h / 2],
  ];
  return html(
    `<svg width="${w}" height="${h + 8}" aria-hidden="true"><polygon points="${corners.map((one) => one.join()).join(' ')}"/>`,
    ...corners.map(([x, y]) => `<path d="M${x} ${y + 6}v-12"/>`),
    '</svg>',
  );
}
/** Where the town of this letter goes on. A saga may have two. */
const saveOf = (id: string) => (isSagaLetter(id) ? goesOnAt(scenarioSave(id)) : scenarioSave(id));
type LetterState = 'sealed' | 'open' | 'won';
function stateOf(id: string): LetterState {
  const { town } = at(saveOf(id));
  if (town && bookOf(town)?.state === 'open') return 'open';
  if (plateOf(letterWords(id).plates)?.[0]) return 'won';
  // Between two episodes of a saga it is still open.
  return town && isSagaLetter(id) ? 'open' : 'sealed';
}
/** Two tablets tied with a thread and a seal, open like a book, or with a wreath: the form says it, and not only the colour. */
const TABLETS: Record<LetterState, string> = { sealed: 'letterClosed', open: 'letterOpen', won: 'letterWon' };

const EMPTY_PLATE = [false, false, false];
/** A plate that lies on its face shows its foot: nobody eats from it yet. */
const BACK =
  '<svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><circle class="clay" cx="22" cy="22" r="21"/><circle class="foot" cx="22" cy="22" r="11.500"/><circle class="turned" cx="22" cy="22" r="16"/><circle class="turned" cx="22" cy="22" r="6"/></svg>';
function storyHtml() {
  const [ax] = STORY.plates[0];
  const top = Math.min(...STORY.plates.map(([, y]) => y)) - 4;
  const path = STORY.plates.map(([x, y]) => `${x - ax} ${y - top}`).join('L');
  const home = at('game').town?.state.story;
  const journeys = EPISODE_LIST.filter((play) => 'moments' in play && at(scenarioSave(play.id)).town);
  const last = lastSave();
  const away = journeys.find((play) => last === scenarioSave(play.id));
  const goesOn = away?.number ?? home?.episode ?? journeys.at(-1)?.number ?? 1;
  return html(
    `<svg class="road" ${placed([ax, top])} width="144" height="56" aria-hidden="true"><path d="M${path}"/></svg>`,
    `<button class="board${isFirst ? ' begin' : ''}" data-key="story" data-do="episode" data-episode="${goesOn}" aria-expanded="${isSame({ episode: goesOn }, chosen)}" ${placed(STORY.board)}>${PLACES.story}</button>`,
    ...EPISODE_LIST.map((play, i) => {
      const { number } = play;
      const isNow = 'moments' in play ? !!at(scenarioSave(play.id)).town : home?.episode === number;
      const isFree = open.includes(number);
      const about = isNow ? PLACES.letter.open : isFree ? '' : TITLE.locked(number - 1);
      const empty =
        'moments' in play ? [false, ...play.goals.filter((g) => !g.main).map(() => false)] : EMPTY_PLATE;
      const dish = isFree ? plateSvg(readPlate(number) ?? empty, 44) : BACK;
      const place = STORY.plates[i];
      return `<button class="on-land dish${isFree ? '' : ' shut'}" data-key="episode-${number}" data-do="episode" data-episode="${number}" aria-expanded="${isSame({ episode: number }, chosen)}" ${named(episodeWords(number).name, about)} ${placed(place)}>${dish}${label(episodeWords(number).name, about)}</button>`;
    }),
  );
}

// ---------- the sheet ----------
function sheetHtml() {
  if (!chosen) return '';
  const inside =
    'place' in chosen
      ? placeHtml(chosen.place, !!chosen.isNew)
      : 'letter' in chosen
        ? letterHtml(chosen.letter)
        : episodeHtml(chosen.episode);
  const { fits, room } = frame();
  const place = fits
    ? `class="box right" style="width:${SHEET.wide}px"`
    : `class="box left" style="width:${SHEET.narrow}px;max-height:${room}px"`;
  return `<section ${place} tabindex="-1" data-key="${Object.values(chosen).join(' ')}">${inside}</section>`;
}
const button = (does: string, words: string, isMain: boolean, data = '') =>
  `<button${isMain ? ' class="main"' : ''} data-do="${does}" ${data}>${words}</button>`;
const nowHtml = ({ town }: Found) =>
  town ? `<p class="dim">${TITLE.town(dateOf(town), countPeople(town))}</p>` : '';
const problemHtml = (one: Found) => (problemOf(one) ? `<p class="warn">${problemOf(one)}</p>` : '');

/** Who he is on this land. The rest of the card he reads on the first day. */
const beginning = (card: string) =>
  card
    .split(/(?<=\.) /)
    .slice(0, 2)
    .join(' ');
function placeHtml(key: string, isNew: boolean) {
  const { name, offers, card } = MAP_WORDS[key] ?? NO_MAP_WORDS;
  const all = townsAt(key);
  const data = `data-map="${key}"`;
  const news = problem || diskSays();
  const says = news && `<p${problem ? ' class="warn"' : ''} role="status">${news}</p>`;
  if (all.length && !isNew)
    return html(
      `<h2>${name}</h2>`,
      `<ul class="towns">${all.map((save) => rowHtml(save, key)).join('')}</ul>`,
      says,
      '<div class="buttons">',
      button('new-town', PLACES.found, false, data),
      '</div>',
    );
  return html(
    `<h2>${name}</h2>`,
    `<p>${offers}</p>`,
    `<p class="dim">${asText(beginning(card).replace(FAMILY, familyNow()))}</p>`,
    foundingHtml(key),
    says,
    '<div class="buttons">',
    button('free-fresh', PLACES.found, true, data),
    all.length > 0 && button('all-towns', TITLE.back, false, data),
    '</div>',
  );
}

// ---------- the towns of one place ----------
/** The town whose buttons are open. Without a choice the one that he played last. */
let picked: MainSave | undefined;
/** The new name that he writes for it. */
let writes: { words: string } | undefined;
/** Why something did not work. */
let problem = '';
function forgetRow() {
  [picked, writes, problem] = [undefined, undefined, ''];
  forgetDisk();
}
function rowHtml(save: MainSave, key: string) {
  const now = at(save);
  const { town } = now;
  const own = nameGiven(town) ?? PLACES.at[key].short;
  const isOpen = save === (picked ?? townsAt(key)[0]);
  const data = `data-save="${save}"`;
  const about = town ? TITLE.town(dateOf(town), countPeople(town)) : problemOf(now);
  if (isOpen && writes)
    return html(
      `<li data-key="${save}" class="open"><div class="naming"><input type="text" data-change="town-name" aria-label="${PLACES.rename}" value="${asText(writes.words)}" placeholder="${PLACES.at[key].short}" maxlength="${LONGEST_NAME}" autocomplete="off" spellcheck="false">`,
      `<button class="main" data-do="give-name" ${data}>${PLACES.rename}</button></div></li>`,
    );
  return html(
    `<li data-key="${save}"${isOpen ? ' class="open"' : ''}>`,
    `<button class="flat" data-do="pick-town" ${data} aria-expanded="${isOpen}"><b>${own}</b><small${town ? '' : ' class="warn"'}>${about}</small></button>`,
    isOpen &&
      html(
        '<div class="buttons">',
        town && button('free-play', TITLE.goOn, true, data),
        backHtml(save, now),
        town && button('write-name', PLACES.rename, false, data),
        town && button('copy-town', PLACES.copy, false, data),
        button('keep-on-disk', DISK.keep, false, data),
        button('remove-town', PLACES.remove, false, data),
        '</div>',
      ),
    '</li>',
  );
}
const nameField = () => onPage('#screen-places .naming input') as HTMLInputElement | null;
function openName(save: MainSave) {
  picked = save;
  writes = { words: at(save).town?.state.freePlay?.names?.town ?? '' };
  commands.refresh();
  nameField()?.focus();
  nameField()?.select();
}
function forgetName() {
  writes = undefined;
  commands.refresh();
  onPage('#screen-places .towns [aria-expanded=true]')?.focus();
}
async function nameTown(save: MainSave, button: HTMLElement) {
  if (!writes || picked !== save) return;
  // Another edit, a second click or leaving the row cancels this request.
  const edit = { words: writes.words };
  writes = edit;
  const stillHere = () => writes === edit && button.isConnected;
  const isOurs = await takeOver(stillHere);
  if (!stillHere()) return;
  problem = isOurs ? (renameTown(save, edit.words) ? '' : DISK.full) : NOT_SAVED.stays;
  refreshTitle();
  forgetName();
}
/** A second click comes while the first one still works. */
let isCopying = false;
async function copyOf(save: MainSave) {
  if (isCopying) return;
  isCopying = true;
  forgetRow();
  picked = save;
  const room = roomFor();
  let at: Awaited<ReturnType<typeof copyTown>> = '';
  try {
    if (room !== 'full') at = await copyTown(save);
  } finally {
    isCopying = false;
  }
  if (at === 'stays' || !at) {
    problem = at ? NOT_SAVED.stays : DISK.full;
    return commands.refresh();
  }
  problem = room ? DISK.nearlyFull : '';
  refreshTitle();
  // Two towns with one name: he may give the new one its own at once.
  openName(at);
}
/** The next town of the list has the keyboard then. */
function remove(save: MainSave) {
  const key = plainName(save).slice('free-'.length);
  const place = townsAt(key).indexOf(save);
  askRemove(save, () => {
    forgetRow();
    refreshTitle();
    const left = townsAt(key);
    picked = left[Math.min(place, left.length - 1)];
    commands.refresh();
    (onPage('#screen-places .towns [aria-expanded=true]') ?? onPage(SHEET_BOX))?.focus();
  });
}
onAction({
  'remove-town': ({ dataset }) => remove(dataset.save as MainSave),
  'pick-town': ({ dataset }) => {
    forgetRow();
    picked = dataset.save as MainSave;
    commands.refresh();
  },
  'write-name': ({ dataset }) => openName(dataset.save as MainSave),
  'town-name': (input) => {
    if (writes) writes = { words: (input as HTMLInputElement).value };
  },
  'give-name': (button) => nameTown(button.dataset.save as MainSave, button),
  'copy-town': ({ dataset }) => copyOf(dataset.save as MainSave),
  'new-town': ({ dataset }) => {
    problem = { '': '', nearly: DISK.nearlyFull, full: DISK.full }[roomFor()];
    if (problem === DISK.full) return commands.refresh();
    const says = problem;
    choose({ place: dataset.map!, isNew: true });
    problem = says;
    commands.refresh();
  },
  'all-towns': ({ dataset }) => choose({ place: dataset.map! }),
});
/** His own town, while he is in the other one. The button asks first, for only one of the two lives. */
function homeOf(id: string): { says: string; button: string } | undefined {
  const there = homeThatWaits(saveOf(id));
  const { town } = there ? at(there) : {};
  return town
    ? {
        says: `<p class="waits">${SAGA_WORDS.homeWaits(dateOf(town))}</p>`,
        button: button('go-on-scenario', SAGA_WORDS.homeTown, false, `data-save="${there}"`),
      }
    : undefined;
}
function letterHtml(id: string) {
  const def = letterWords(id);
  const isFree = !def.after || open.includes(def.after + 1);
  const now = at(saveOf(id));
  const { town } = now;
  const home = homeOf(id);
  // The town of a saga goes on through its door, also after a count.
  const isOver = !!town && !isSagaLetter(id) && bookOf(town)?.state !== 'open';
  const plate = plateOf(def.plates);
  const data = `data-scenario="${id}"`;
  const again = plate?.[0]
    ? SCENARIO_TITLE.replay
    : town || problemOf(now)
      ? SCENARIO_TITLE.again
      : SCENARIO_TITLE.begin;
  return html(
    `<h2>${asText(def.name)}</h2>`,
    def.after && `<p class="dim">${isFree ? episodeWords(def.after + 1).when : TITLE.locked(def.after)}</p>`,
    plate?.[0] && `<p class="won">${mark('done')}${SCENARIO_TITLE.won}</p>`,
    `<p>${asText(def.line)}</p>`,
    `<p>${asText(def.paragraph)}</p>`,
    town ? nowHtml(now) : `<p class="dim">${SCENARIO_TITLE.minutes(def.minutes)}</p>`,
    def.here && `<p class="dim">${def.here}</p>`,
    home?.says,
    problemHtml(now),
    plate && plateSvg(plate, 88),
    '<div class="buttons">',
    town && button('go-on-scenario', TITLE.goOn, !isOver, `${data} data-save="${saveOf(id)}"`),
    home?.button,
    backHtml(saveOf(id), now),
    isFree && button('begin-scenario', again, !town || isOver, data),
    '</div>',
  );
}
function episodeHtml(number: number) {
  const play = episodeOf(number);
  if ('moments' in play) return letterHtml(play.id);
  const { name, when } = episodeWords(number);
  const { line, about } = EPISODE_INVITATIONS[number];
  const story = at('game');
  const isNow = story.town?.state.story?.episode === number;
  const isFree = open.includes(number);
  const again = isFirst ? PLACES.begin : isNow ? SCENARIO_TITLE.again : SCENARIO_TITLE.begin;
  return html(
    `<h2>${name}</h2><p class="dim">${isFree ? when : TITLE.locked(number - 1)}</p>`,
    `<p>${line}</p><p class="dim">${about}</p>`,
    number === 1 && `<p><b>${FORD.name}.</b> ${FORD.line}</p><p class="dim">${FORD.about}</p>`,
    readPlate(number) && plateSvg(readPlate(number)!, 88),
    isNow && nowHtml(story),
    problemHtml(story),
    '<div class="buttons">',
    isNow && button('continue-story', TITLE.goOn, true),
    backHtml('game', story),
    isFree && button('play-episode', again, !isNow, `data-episode="${number}"`),
    '</div>',
  );
}

const SHEET_BOX = '#screen-places > section';
const onPage = (selector: string) => document.querySelector<HTMLElement>(selector);
/** What he clicks for this sheet. */
function boardOf(one: Chosen) {
  if ('place' in one) return onPage(`#screen-places .board[data-place="${one.place}"]`);
  if ('letter' in one) return onPage(`#screen-places .letter[data-scenario="${one.letter}"]`);
  return onPage(`#screen-places .dish[data-episode="${one.episode}"]`);
}
/** The sheet opens and has the keyboard, or it closes, and its board has it again. */
function choose(one: Chosen) {
  forgetFounding();
  forgetRow();
  chosen = isSame(one, chosen) ? undefined : one;
  commands.refresh();
  (chosen ? onPage(SHEET_BOX) : boardOf(one))?.focus();
}
onAction({
  places: () => showPlaces(),
  place: ({ dataset }) => {
    const { place } = dataset;
    // The board closes the sheet, whatever it shows of this place.
    choose(isPlace(place!) ? chosen! : { place: place! });
  },
  letter: ({ dataset }) => choose({ letter: dataset.scenario! }),
  episode: ({ dataset }) => choose({ episode: Number(dataset.episode) }),
});
/** Enter on the sheet itself is its red button, as on every other screen. A key that is held down from the board is not. */
document.addEventListener('keydown', (e) => {
  const field = nameField();
  if (e.key === 'Enter' && !e.isComposing && field && e.target === field) {
    e.preventDefault();
    onPage('#screen-places .naming button')?.click();
    return;
  }
  if (e.key !== 'Enter' || e.repeat || !(e.target as HTMLElement).matches(SHEET_BOX)) return;
  e.preventDefault();
  onPage(`${SHEET_BOX} button.main`)?.click();
});
/** The arrows go to the nearest thing on the land in that direction, from the sheet as from its board. Whoever writes a name
 * moves in his word. */
const WAYS: Record<string, Point> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
document.addEventListener('keydown', (e) => {
  const way = WAYS[e.key];
  const page = document.getElementById('screen-places');
  // Something may lie over the map: a question, the settings or the handbook.
  const isOnTop = page && [...document.querySelectorAll('dialog[open]')].at(-1) === page;
  if (!way || !isOnTop || e.target instanceof HTMLInputElement) return;
  const things = [...page.querySelectorAll<HTMLElement>('.town,.room,.board[data-do],.letter,.dish')];
  const middle = (thing: Element): Point => {
    const { left, right, top, bottom } = thing.getBoundingClientRect();
    return [(left + right) / 2, (top + bottom) / 2];
  };
  const board =
    chosen && document.activeElement?.closest('section') ? boardOf(chosen) : document.activeElement;
  const now = things.find((thing) => thing === board);
  const from: Point = now ? middle(now) : [innerWidth / 2, innerHeight / 2];
  let best: HTMLElement | undefined;
  let least = Number.POSITIVE_INFINITY;
  for (const thing of things) {
    if (thing === now) continue;
    const [x, y] = middle(thing);
    const along = (x - from[0]) * way[0] + (y - from[1]) * way[1];
    const aside = Math.abs((x - from[0]) * way[1]) + Math.abs((y - from[1]) * way[0]);
    if (along < 4 && now) continue;
    // What lies straight ahead comes before what is near but beside the way.
    const far = Math.abs(along) + 2 * aside;
    if (far < least) [best, least] = [thing, far];
  }
  best?.focus();
  e.preventDefault();
});
let resized = 0;
addEventListener('resize', () => {
  clearTimeout(resized);
  resized = window.setTimeout(refreshPlaces, 200);
});

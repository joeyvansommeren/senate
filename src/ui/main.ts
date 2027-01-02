// The start of the page: the title, the loop, and the way from one town to the next.

import { box } from '../blackbox/box';
import { isId, REPORT_KEY } from '../blackbox/report';
import { BUILDINGS } from '../data/buildings';
import { EPISODES, episodeAfter } from '../data/episodes';
import { GOOD_DEFS, GOODS, ROOM } from '../data/goods';
import type { Level } from '../data/levels';
import { ARRETIUM, mapOf } from '../data/maps';
import { scenarioOf } from '../data/scenarios';
import { BUILDING_NAMES, DISK, GOOD_ICONS, GOOD_NAMES, MONTH_NAMES, NOT_SAVED } from '../data/text';
import * as cards from '../data/text/cards';
import { SAGA_WORDS } from '../data/text/sagas';
import { MONTH, TICK_MS } from '../data/year';
import { aimOwed, sawAim } from '../sim/aim';
import { today } from '../sim/calendar';
import { prepareCoast } from '../sim/coast';
import { beginFreePlay } from '../sim/freePlay';
import { tileAt, xyOf } from '../sim/ground';
import { countPeople } from '../sim/homes';
import { watchSuppers } from '../sim/lastSupper';
import { whyLeft } from '../sim/leaving';
import { isHomeOf } from '../sim/otherTown';
import { comeHome, episodeOf, firstSight, goOn, isInOtherTown, keepTown, readyTown } from '../sim/saga';
import { loadTown, saveTown } from '../sim/save';
import { bookOf, playOf } from '../sim/scenario';
import { Town } from '../sim/town';
import type { Bld, Names, News } from '../sim/types';
import { chooseWar } from '../sim/war/setting';
import {
  type ArtHold,
  asBackdrop,
  bringArt,
  fetchAhead,
  holdArt,
  isArtComing,
  isArtHere,
  loadTheme,
  missingSprites,
  showArtOf,
  waitsForArt,
} from '../view/art';
import { rectOfTown } from '../view/buildings';
import { glideTo, middleOf, type Point, project } from '../view/camera';
import { snowMemory } from '../view/greatPicture';
import { bringLand, isFar, newChoice, whenHere } from '../view/lands';
import { prepareSides } from '../view/sidesAhead';
import { roofs } from '../view/snowRoofs';
import { forgetAnnals, picturedYears, stepAnnals, watchAnnals } from './annals';
import { markSprings, placeAqueductCard, refreshAqueductCard } from './aqueductCard';
import { ask, episodeWords } from './ask';
import { refreshBar, setSpeed } from './bar';
import { placeBlockCard, refreshBlockCard } from './blockTool';
import { closeCard, drawCard, hasCard, isNoticeBehind, refreshCard, wireCard } from './card';
import { forgetChoice, hasOwnWork } from './choices';
import { placeCrossingCard, refreshCrossingCard } from './crossingCard';
import { roomFor } from './disk';
import { placeDitchCard } from './ditchTool';
import { $, onAction, wireActions } from './dom';
import { lightLamps, refreshCards, showEnd, showRuin } from './episode';
import { placeFieldNote } from './fieldTool';
import { forgetFounding, levelFor, namesFor } from './founding';
import { commands, game, lookAgain, storage } from './game';
import { buildPlan } from './gardens';
import { ageGoals, beginGoals, wireGoals } from './goals';
import { wireGreatWorks } from './greatWork';
import { GROUPS } from './groups';
import { refreshGuide } from './guide';
import { closeInfo, refreshInfo, showInfo } from './info';
import { livePlaces, prepareLand, refreshPlaces, showPlaces } from './italyPage';
import { wireKeys } from './keys';
import { inTime, isPainted, letGoOfTown, refreshLate, wireLate } from './late';
import { closeLedger, forgetPages, isLedgerOpen, refreshLedger, wireLedger } from './ledger';
import { refreshLenses, setLens, showPlan } from './lenses';
import { refreshLetter } from './letter';
import { freeMiddle, freeRoom } from './look';
import {
  ageNotice,
  clearNotices,
  closeNotice,
  sayNow,
  saySlowed,
  takeNotice,
  waitingNotices,
  wireNotices,
} from './notices';
import { hasLocks, hold, isAway, letGo, lookAround, onlyHere, takeOver, watchWindows } from './oneWindow';
import { showAimDone } from './ownAim';
import { showDistrict, wireDistricts } from './pageDistricts';
import { prepareForecast } from './pageFood';
import { takePhotos } from './photo';
import { cleanSets, forgetTest } from './places';
import { lookNow, mapMoved, refreshHand, wirePointer } from './pointer';
import { placeQuarryCard, refreshQuarryCard } from './quarryCard';
import { isCardOwed, openRank, rememberRank, sawCard, showRank, townAtLastRank } from './rankCard';
import { action, protectCanvas, watchProblems } from './recovery';
import { askTwoTowns, firstDayOf, isSagaLetter, letterOfTown, letterWords, showShutDoor } from './sagas';
import { placeOf } from './saveNames';
import {
  claimSave,
  endSave,
  type Found,
  findSave,
  forgetProblems,
  freeSave,
  gameIdOf,
  goesOnAt,
  goOnHere,
  isLeft,
  isOfGame,
  isSameGame,
  januarySaveOf,
  lastFarMap,
  leaveAside,
  leaveOther,
  type MainSave,
  mainSaveOf,
  newId,
  newPlace,
  ownsSave,
  passSave,
  playsNow,
  readSave,
  type SaveName,
  sagaSave,
  saveThere,
  savingProblem,
  scenarioSave,
  startOf,
  staysThere,
  textOf,
  waitingIn,
  wayBack,
  writeSave,
} from './saves';
import { type Departure, firstDay } from './scenarioStart';
import { firstTownOf, showWon } from './scenarios';
import { sceneNow } from './scene';
import { clockStops, closeAllScreens, closeScreen, isOpen, refreshScreens, setCalm } from './screens';
import { readSettings } from './settings';
import { drawSmallMap, forgetSmallMap, refreshSmallMap, wireSmallMap } from './smallMap';
import {
  hear,
  hearMusic,
  hushMusic,
  isSoundReady,
  play,
  playPhrase,
  prepareSound,
  type SoundName,
  soundWork,
  startSound,
} from './sound';
import { placeTheatreCard, refreshTheatreCard } from './theatreCard';
import {
  askFresh,
  askLeave,
  askNoReplay,
  isAsShown,
  onTitleChange,
  readTitle,
  refreshTitle,
  sayNoWay,
  shownSave,
  showTitle,
} from './title';
import { closeFind, knowTools, refreshTools, setTool, wireTools } from './tools';
import { placeShade } from './touch';
import { prepareItaly } from './tradeMap';
import { troublesNow } from './troubles';
import { makeVillage, VILLAGE_MIDDLE } from './village';
import { fightWaits, watchFight } from './war/battle';
import { warChosen } from './war/choice';
import { forgetDefence } from './war/defence';
import { isStillThere, januaryWay, startWay, type Way } from './waysBack';
import { welcomeSays } from './welcome';
import { askWhich } from './which';
import { dressWorkshop } from './workshop';

/** The panels refresh after so many milliseconds. */
const PANEL_TIME = 250;
/** Above this speed the ticks of one picture get at most so many milliseconds. A large town on a slow computer then lives a
 * little less fast, and the picture does not stop. */
const NORMAL_SPEED = 4;
/** The same kind of news stops speed 10 again only after so many months. */
const SAME_NEWS = 6;
const FAST_TIME = 6;
/** After a pause of the browser the town goes on from here, and does not catch up. */
const LONGEST_FRAME = 100;
/** The title is drawn and answers before more pictures come. */
const QUIET_TITLE = 300;
/** In a new town these come next, and nobody should wait for them with a plan in his hand. */
const QUIET_TOWN = 10_000;
/** At the end of an episode you look at your town for so long, before the report. */
const CALM_TIME = 3500;
/** And at most so much longer, if a picture of the town of before is still on a website. */
const LATE_PHOTO = 10_000;

const { view } = game;
/** The month that was saved last. */
let savedMonth = -1;
/** The tick at which this window opened its town, and the name of that month. */
let openedAt = -1;
/** An old town may already have grown past its last count when the player opens it. */
let endedOnEntry = false;
const monthOf = (tick: number) => Math.floor(tick / MONTH);
let since = '';
/** When the calm view at the end began, 0 = no end now. */
let calmFrom = 0;
let afterCalm = (_before: Town | null) => {};
/** The town of before, for its photo, and the pictures that it needs. */
let beforeCalm: { town: Town | null; art?: ArtHold } = { town: null };
function endCalm() {
  calmFrom = 0;
  beforeCalm.art?.letGo();
  beforeCalm = { town: null };
}
/** The episode whose end was shown last. The browser may not remember it, so this page does. */
let reported = '';
/** The town to go back to when the kiln closes. */
let january: Way | null = null;
/** The first day of this episode, for the same page. */
let start: Way | null = null;
/** Its text, as long as that must still be saved. A later month never takes the place of that day. */
let owed: string | undefined;

const isTitle = () => isOpen('title');

// ---------- from town to town ----------
/** The middle of the homes, in the picture. */
function middleOfTown(town: Town): Point {
  const { left, right, top, bottom } = rectOfTown(view, town);
  return [(left + right) / 2, (top + bottom) / 2];
}

/** Pixels between a place and the panels, and room for the roofs above it. */
const FREE_EDGE = 60;
const ROOF = 135;
/** Where the camera stands when the work begins: the family house and the gate between the panels, and as much as
 * possible of the good land for homes. */
function startPosition(): Point {
  const { town } = game;
  const { family, gate, placeA } = town.map.places;
  const spots = (tiles: (number | undefined)[]) =>
    tiles.filter((tile) => tile !== undefined).map((tile) => middleOf(view, town, tile));
  const first = spots([family, gate ?? town.map.gate]);
  const all = [...first, ...spots([placeA])];
  const room = freeRoom();
  // A short guide leaves the top left free for the gate. If both panels are tall,
  // use the next sharp zoom step so the first street fits between them.
  const [house, entrance] = first;
  const labelWidth = 96;
  if (entrance && room.left && Math.abs(house[0] - entrance[0]) + labelWidth > room.right - room.left) {
    const aboveGuide = $('guide').getBoundingClientRect().top - room.top;
    if (
      aboveGuide >= ROOF + FREE_EDGE &&
      entrance[0] < house[0] &&
      entrance[1] < house[1] &&
      house[0] - entrance[0] <= room.right - 3 * FREE_EDGE
    ) {
      return [Math.round(room.right - 2 * FREE_EDGE - house[0]), Math.round(room.top + ROOF - entrance[1])];
    }
    view.zoom(0.5);
    const scale = view.world.scale.x;
    return [
      Math.round((room.left + room.right - (house[0] + entrance[0]) * scale) / 2),
      Math.round(room.top + ROOF - Math.min(house[1], entrance[1]) * scale),
    ];
  }
  const move = (side: 0 | 1, from: number, to: number) => {
    const least = (places: Point[]) => Math.min(...places.map((place) => place[side]));
    const most = (places: Point[]) => Math.max(...places.map((place) => place[side]));
    const middleOfAll = (places: Point[]) => (from + to) / 2 - (least(places) + most(places)) / 2;
    // A small window: the house and the gate share the little room that there is.
    if (most(first) - least(first) > to - from) return Math.round(middleOfAll(first));
    const wanted = middleOfAll(all);
    return Math.round(Math.max(from - least(first), Math.min(to - most(first), wanted)));
  };
  return [
    move(0, room.left + FREE_EDGE, room.right - FREE_EDGE),
    move(1, room.top + ROOF, room.bottom - FREE_EDGE),
  ];
}

/** The card is read. A map that opened on its best view goes to the gate now. */
function goToStart() {
  // He looks at what stands there, and begins beside it.
  if (episodeOf(game.town)?.episode.stands) return;
  if (game.town.map.places.view !== undefined) glideTo(view, game.town, [0, 0], startPosition());
}

/** A scenario begins in a town that is there already. */
function showTown() {
  const [x, y] = middleOfTown(game.town);
  const [atX, atY] = freeMiddle();
  view.world.position.set(Math.round(atX - x), Math.round(atY - y));
}
/** The view with which every town opens. */
function firstView() {
  const { town } = game;
  view.glide = undefined;
  view.turn = 0;
  view.resetZoom();
  if (town.isTest) view.centre(town, town.map.size / 2, town.map.size / 2);
  else if (town.state.freePlay?.scenario) showTown();
  else {
    // Some land deserves a look before the work begins. After the card the camera goes to the gate: see goToStart().
    const sight = firstSight(town) ?? town.map.places.view;
    if (sight !== undefined && ask.openingCard(town)) view.centre(town, ...xyOf(town, sight));
    else view.world.position.set(...startPosition());
  }
  lookAgain();
}

let nextPictures: ReturnType<typeof setTimeout> | undefined;
/** Puts this town on the screen. */
function enter(town: Town, playing = true) {
  newChoice();
  closeCard();
  closeAllScreens();
  setCalm(false);
  endCalm();
  rest = 0;
  game.town = town;
  watchSuppers(town);
  box.open(town, playing);
  town.news = [];
  savedMonth = town.month();
  openedAt = town.state.tick;
  endedOnEntry = !!town.state.story?.ended;
  since = MONTH_NAMES[today(town).month - 1];
  lastNews.clear();
  view.reset();
  showArtOf(town);
  letGoOfTown();
  clearTimeout(nextPictures);
  if (playing)
    nextPictures = setTimeout(async () => {
      await fetchAhead('river', 'lateHomes');
      if (town.state.freePlay?.snow) await roofs.bring().catch(() => {});
    }, QUIET_TOWN);
  view.chosen = {};
  view.asked = undefined;
  view.proposed = undefined;
  view.lens = 'none';
  game.lastBuilt = undefined;
  forgetPages();
  forgetDefence();
  forgetAnnals();
  forgetSmallMap();
  beginGoals();
  owed = undefined;
  forgetProblems();
  clearNotices(waitingIn(town));
  knowTools();
  if (game.town.state.freePlay) prepareItaly().catch(() => {});
  setTool('hand');
  showInfo();
  refresh();
  firstView();
}

function textNow() {
  lightLamps();
  return textOf(game.town, waitingNotices());
}
function write(name: SaveName) {
  // The news of a small goal may still wait for the next picture, and the player may leave before it.
  lightLamps();
  const isSaved = writeSave(name, game.town, waitingNotices());
  if (isSaved && name === mainSaveOf(game.town)) {
    playsNow(mainSaveOf(game.town));
    forgetChoice(game.town);
  }
  return isSaved;
}

/** The first moment of an episode: a save to go back to. */
function beginEpisode() {
  const saga = game.town.state.freePlay?.saga;
  if (saga)
    box.change(() => {
      saga.mark = newId();
    });
  owed = textNow();
  const isSafe = saveBoth();
  // Only after the town itself is safe. Else its old save would stand beside a first day that is not its own. In a browser without room
  // the loss offers the first day of the whole saga.
  if (saga && isSafe) write(startOf(mainSaveOf(game.town)));
  refreshCards();
}

const storyTown = () => new Town(ARRETIUM);
function newGame() {
  const town = storyTown();
  claimSave(town);
  hold();
  enter(town);
  setSpeed(1);
  beginEpisode();
}
/** A new town of free play on this map. */
function newFreePlay(mapKey: string, level: Level = 'roman', names?: Names, name = freeSave(mapKey)) {
  const town = new Town(mapOf(mapKey), 'freePlay', level);
  if (names) town.state.freePlay!.names = names;
  chooseWar(town, warChosen());
  claimSave(town, name);
  hold();
  beginFreePlay(town, gameIdOf(town));
  enter(town);
  setSpeed(1);
  beginEpisode();
  rememberRank(town);
}
/** The first day of a scenario. It takes the place of the town that played it before. */
const townOfScenario = (id: string, from?: Departure) =>
  isSagaLetter(id) ? firstDayOf(id) : firstDay(scenarioOf(id), { ...from, readSave, isSameGame });
function newScenario(id: string, from?: Departure) {
  const town = townOfScenario(id, from);
  claimSave(town);
  hold();
  enter(town);
  setSpeed(1);
  beginEpisode();
}
const askScenario = (id: string, from?: Departure) =>
  askFresh(
    () => townToLose(scenarioSave(id)),
    letterWords(id).name,
    () => townOfScenario(id, from),
    () => newScenario(id, from),
    scenarioSave(id),
  );
/** The page of the loss goes. If it still has something to say, it comes back and says what lies in the browser now. */
function askOnceMore() {
  closeScreen('ruin');
  closeScreen('end');
  save();
  refresh();
}
/** What leads away from a last page. Another window may have gone on with this town while it was open. Then nothing happens here. */
const fromHere = (go: () => void, button: HTMLElement) =>
  onlyHere(() => (ownsSave(game.town) ? go() : askOnceMore()), button);
/** After a loss: the first day of this episode again, in the same town. */
function askEpisodeAgain() {
  const { town: now } = game;
  const way = start;
  const name = mainSaveOf(now);
  const begin = () => {
    if (!way || !isStillThere(way, now)) return askOnceMore();
    passSave(now, way.town);
    hold();
    enter(way.town);
    setSpeed(1);
    beginEpisode();
  };
  if (!way || !isStillThere(way, now)) return askOnceMore();
  askFresh(
    () => townToLose(name),
    way.name,
    () => way.town,
    begin,
    name,
  );
}
/** The town of his own, while the player is in the other one of a saga. */
const homeOfSaga = (town: Town) => readSave(sagaSave(town.state.freePlay!.saga!.id));
/** Through the door to the next episode of a saga: on in the same town, away to another one, or home again. A copy of the town goes, so
 * that nothing has happened to the one on the screen before the other one is ready. */
function goThroughDoor() {
  const { town } = game;
  const isAbroad = isInOtherTown(town);
  const home = isAbroad ? homeOfSaga(town) : null;
  const from = isAbroad ? home : town;
  const copy = from && loadTown(saveTown(from)).town;
  const parted = newId();
  const next = copy && (isAbroad ? comeHome(copy, town) : goOn(copy, { withScar: true, parted }));
  if (!next) return showShutDoor(town, home);
  // His own town gets the word of the parting too. Nobody leaves before it is saved with it: else there is no way back.
  if (isInOtherTown(next)) {
    const { saga } = town.state.freePlay!;
    const was = saga!.parted;
    box.change(() => {
      saga!.parted = parted;
    });
    if (!save()) {
      box.change(() => {
        if (was) saga!.parted = was;
        else delete saga!.parted;
      });
      return showShutDoor(town, home, `${NOT_SAVED[savingProblem() ?? 'failed']} ${SAGA_WORDS.saveFirst}`);
    }
  }
  enterNext(next, isAbroad ? home : town);
}
/** The ready town of the next episode takes the place of his own, which does not open or has no room for the story: see showShutDoor(). */
function goToReady() {
  const { town } = game;
  const next = readyTown(town);
  if (next) enterNext(next, isInOtherTown(town) ? homeOfSaga(town) : town);
}
/** "before" is the town that goes on as the next one. Where it has the same place, it keeps its save. Any other place may hold a town from
 * another life of this saga, and nobody replaces that without a question. */
function enterNext(next: Town, before: Town | null) {
  const place = placeOf(next);
  const isSame = !!before && placeOf(before) === place && belongsHere(before);
  const begin = () => {
    if (isSame) passSave(before, next);
    else claimSave(next, place);
    hold();
    enter(next);
    setSpeed(1);
    beginEpisode();
  };
  const go = () =>
    isSame
      ? isPainted(next, go) && begin()
      : askFresh(
          () => townToLose(place),
          playOf(next)!.def.name,
          () => next,
          begin,
          place,
        );
  if (save()) go();
  else askLeave(go);
}
/** Is this his own town of the same road? A ready town replaces it, and he was told why. */
const belongsHere = (before: Town) => before === game.town || isHomeOf(before, game.town);
/** A copy of the town of a saga, with all its parts open and a place of its own. The one of the saga stays where it is. */
function playFree() {
  const { town } = game;
  const copy = loadTown(saveTown(town)).town;
  if (!copy || !keepTown(copy) || !isPainted(copy, playFree)) return;
  const begin = () => {
    claimSave(copy, newPlace(copy.map.key));
    hold();
    enter(copy);
    setSpeed(1);
    beginEpisode();
    rememberRank(copy);
  };
  if (save()) begin();
  else askLeave(begin);
}
/** Founds a town beside those that stand on this land already. */
function foundTown(mapKey: string) {
  const land = () => {
    const town = new Town(mapOf(mapKey), 'freePlay', levelFor(mapKey));
    chooseWar(town, warChosen());
    return town;
  };
  // Another window may begin a town on the same land until then. This one takes a place beside it.
  if (!isPainted(land, () => onlyHere(() => foundTown(mapKey)))) return;
  newFreePlay(mapKey, levelFor(mapKey), namesFor(), newPlace(mapKey));
  forgetFounding();
}
/** From a town of free play to a new one on the same land. This one is saved first, or it stays on the screen. */
function leaveForNew() {
  const { key } = game.town.map;
  const goOn = () => {
    toTitle();
    showPlaces(key);
  };
  if (save()) goOn();
  else askLeave(goOn);
}
/** "Continue" opens the save that the title shows, and nothing else. It never makes a town. */
function goOnWith(name: MainSave) {
  const town = isAsShown(name) ? readSave(name) : null;
  // The save changed since the title came. The title says what is there now.
  if (!town) return refreshTitle();
  if (isLeft(town)) return askWhere(town, () => goOnWith(name));
  if (!isPainted(town, () => goOnWith(name))) return;
  hold();
  playsNow(name);
  goOnIn(town);
}
/** He opens his own town of a saga while he is in the other one. "here" opens it once more, when the other one is put aside. */
function askWhere(home: Town, here: () => void, neither?: () => void) {
  const there = goesOnAt(mainSaveOf(home));
  const other = readSave(there);
  if (!other) return refreshTitle();
  askTwoTowns(other, {
    there: () => commands.openPlace(there),
    here: () => {
      if (!leaveOther(home)) return false;
      here();
      return true;
    },
    neither,
  });
}
/** His town does not open any more, and its last 1 January does. What lies there is put aside first: a later version may open it. */
async function goBack(name: MainSave, button: HTMLElement) {
  // Another window may be playing it. That one saves and lets go first, and then nobody else writes here.
  const isOurs = await takeOver(() => button.isConnected);
  if (!button.isConnected) return;
  if (!isOurs) return sayNoWay(name, NOT_SAVED.stays);
  const back = isAsShown(name) ? wayBack(name) : null;
  // Nothing is put aside before its pictures are here. Until then the other window has its town back.
  if (back && !isPainted(back.town, () => goBack(name, button))) return letGo();
  if (!back || !goOnHere(back.town, back.over)) {
    letGo();
    // Something else lies there now, and the title shows it. Or the browser has no room for the copy.
    return sayNoWay(name, back && saveThere(name) === back.over ? DISK.full : undefined);
  }
  const { town } = back;
  hold();
  playsNow(name);
  goOnIn(town);
  save();
  rememberRank(town);
}
function goOnIn(town: Town) {
  enter(town);
  // A save from before the ids has no January of its own. This month is better than nothing. A January that does not open
  // stays as it is until the next one.
  const before = findSave(januarySaveOf(town));
  const isBroken = !before.town && before.problem !== 'missing';
  if (!isBroken && !januaryWay(town)) owed = textNow();
  openRank(town);
  setSpeed(1);
  // What the sign writer still has to tell about a roof he does not say twice.
  const isTold = waitingNotices().some((name) => name.startsWith('fire-'));
  const trouble = troublesNow().find(({ about }) => !isTold || about !== 'fire');
  const says = !ask.openingCard(town) && welcomeSays(town, trouble?.text, trouble?.key.startsWith('fire '));
  if (says) sayNow(says);
}
/** The town is open in another window. That one saves it and lets go, and here it goes on from there. */
async function playHere() {
  const { town } = game;
  const name = mainSaveOf(town);
  const isOurs = await takeOver();
  if (game.town !== town || isTitle()) return;
  // Nobody else touched this town: what was built here in the meantime stays.
  if (isOurs && ownsSave(town)) {
    save();
    return refresh();
  }
  const latest = isOurs && readSave(name);
  if (!latest) {
    staysThere(name);
    return refresh();
  }
  // Until its pictures are here the other window has its town back, and whoever goes back has taken nothing.
  const waits = () => {
    letGo();
    hold();
  };
  if (isLeft(latest)) return askWhere(latest, () => void playHere(), waits);
  if (!isPainted(latest, playHere)) return waits();
  if (!hasOwnWork(town, monthOf(openedAt))) {
    playsNow(name);
    return goOnIn(latest);
  }
  askWhich(latest, since, {
    other: () => {
      // The other window may have played on while he read the question.
      const now = readSave(name);
      // It has something new since then. He chooses again when that can be seen.
      if (now && !isPainted(now, playHere)) {
        waits();
        return true;
      }
      if (!now || !leaveAside(town, waitingNotices())) return false;
      playsNow(name);
      goOnIn(now);
      return true;
    },
    here: () => {
      // The January that lies there is a way back for this town only if it is from before the two windows parted.
      const back = readSave(januarySaveOf(town));
      if (!goOnHere(town)) return false;
      if (!back || !isOfGame(back, town) || back.state.tick > openedAt) owed = textNow();
      saveBoth();
      refresh();
      return true;
    },
    // He goes on looking, and the other window has its town back.
    neither: waits,
  });
}
/** The same town on the first day of a later episode. Nothing happens to the town itself. */
function ahead(episode: number, now: Town) {
  const { town } = loadTown(saveTown(now));
  town?.startEpisode(episode);
  return town ?? now;
}
/** A later episode in the town of the one before. */
function goOnInto(episode: number, town: Town) {
  town.startEpisode(episode);
  enter(town);
  setSpeed(1);
  beginEpisode();
}

/** What a new game would replace. Another window may have saved a later town than the one on this screen. */
function townToLose(name: MainSave = 'game'): Found {
  const { town } = game;
  return isTitle() || mainSaveOf(town) !== name || !ownsSave(town) ? findSave(name) : { town };
}

/** The town that "Continue" opens. Its opening card is for the player, and here life goes on without it. */
function ownTown() {
  const saved = readTitle();
  while (saved && ask.openingCard(saved)) saved.nextCard();
  return saved;
}
/** Behind the title lives a copy of the town that "Continue" opens, or a village that comes with the game. Nothing that
 * happens there is saved: see save(). */
function toTitle(saved = ownTown()) {
  // A town whose pictures are still on a website waits for them out of sight.
  const own = saved && isArtHere(saved) ? saved : undefined;
  letGo();
  enter(own ?? asBackdrop(makeVillage()), false);
  showTitle();
  const [x, y] = own ? middleOfTown(own) : project(view, game.town, VILLAGE_MIDDLE.x, VILLAGE_MIDDLE.y);
  const { right } = $('screen-title').getBoundingClientRect();
  view.world.position.set(Math.round((right + innerWidth) / 2 - x), Math.round(innerHeight / 2 - y));
}

/** The town as it was when this episode began. */
function townBefore(now: Town): Town | null {
  const { number, after, map } = EPISODES[now.state.story!.episode];
  if (!after) return new Town(mapOf(map));
  const town = readSave(endSave(after));
  if (!town || !isSameGame(town, now)) return null;
  town.startEpisode(number);
  return town;
}

/** For automatic checks: opens a map without the title. Test maps are never saved. */
function open(mapKey: string, fresh = false): void | Promise<void> {
  if (isFar(mapKey)) return whenHere(mapKey, () => open(mapKey, fresh));
  const map = mapOf(mapKey);
  const isFree = map.modes[0] === 'freePlay';
  const name = isFree ? freeSave(mapKey) : 'game';
  const found: Found =
    fresh || !(isFree || map === ARRETIUM) ? { town: null, problem: 'missing' } : findSave(name);
  // Here too a save that does not open stays what it is.
  if (!found.town && found.problem !== 'missing') return toTitle();
  if (found.town) {
    hold();
    playsNow(name);
    enter(found.town);
    openRank(found.town);
  } else if (isFree) newFreePlay(mapKey);
  else {
    const town = new Town(map);
    claimSave(town);
    if (town.isTest) letGo();
    else hold();
    enter(town);
  }
  // A script does not read the card.
  box.change(() => {
    while (isFree && ask.openingCard(game.town)) game.town.nextCard();
  });
  refreshCards();
  if (isFree && !found.town) firstView();
}

/** False if this town could not be saved. */
const save = () => isTitle() || game.town.isTest || write(mainSaveOf(game.town));
/** The town, and then the one to go back to. If the browser has no room for that one, the same text is tried again each
 * month. If it has no room at all, both saves of an older game stay as they are. */
function saveBoth() {
  const { town } = game;
  const isSafe = save();
  if (isSafe && owed && writeSave(januarySaveOf(town), town, [], owed)) owed = undefined;
  return isSafe;
}
function saveEachMonth() {
  const { town } = game;
  if (town.month() === savedMonth) return;
  savedMonth = town.month();
  if (town.isTest) return;
  if (today(town).month === 1) owed = textNow();
  if (ask.ruin(town)) save();
  else saveBoth();
  // Early enough, while there is still room for a few more towns.
  if (today(town).month === 1 && roomFor() === 'nearly') sayNow(DISK.nearlyFull);
}
// ---------- the loop ----------
let last = performance.now();
let panelsAt = 0;
/** Part of a tick that is left from the last frame. */
let rest = 0;

/** How fast the town lives now. A screen may stop it, and behind the title it goes on. */
const speedNow = () => {
  if (clockStops() || ask.ruin(game.town) || fightWaits()) return 0;
  // Who talks with somebody lets the months go by slowly, but the town goes on.
  return isTitle() ? 1 : hasCard() ? Math.min(1, game.speed) : game.speed;
};

/** Milliseconds: a frame with less work than the first is quiet, and then the coast gets the second. */
const QUIET_FRAME = 8;
const COAST_TIME = 2;
const COAST_TOOLS = ['port', 'slip'] as const;

function frame(now: number) {
  if (!box.stopped) box.guard('frame', () => playFrame(now));
}

function playFrame(now: number) {
  if (isOpen('places')) livePlaces(now);
  view.begun = performance.now();
  const { town } = game;
  bringArt();
  const speed = waitsForArt() ? 0 : speedNow();
  view.speed = speed;
  const passed = Math.min(LONGEST_FRAME, now - last);
  last = now;
  const end = speed > NORMAL_SPEED ? performance.now() + FAST_TIME : Number.POSITIVE_INFINITY;
  if (
    !box.guard('step', () => {
      for (rest += (passed / TICK_MS) * speed; rest >= 1 && !ask.ruin(town); rest--) {
        if (performance.now() > end) {
          rest %= 1;
          break;
        }
        town.step();
        box.stepped();
      }
    })
  )
    return;
  if (!box.guard('draw', () => draw(town, now, speed))) return;
  // A quiet frame looks at a piece of the coast, so that a port or a yard in the hand glows at once.
  if (performance.now() - view.begun < QUIET_FRAME) prepareCoast(town, COAST_TOOLS, COAST_TIME);
  // And a quiet one lays a piece of the great works as the next turn of the map shows them.
  if (performance.now() - view.begun < QUIET_FRAME) prepareSides(view, town);
  if (now - panelsAt > PANEL_TIME) {
    panelsAt = now;
    box.guard('refresh', () => refreshPanels(now));
  }
}

function draw(town: Town, now: number, speed: number) {
  refreshHand();
  const stamp = [town.revision, game.marksRevision, Math.floor(town.state.tick / 60), town.state.map].join(
    '.',
  );
  const news = town.news.splice(0);
  for (const { what, key } of news)
    if (key || what !== 'move') box.note('news', key && isId(key) ? key : what);
  // The homes must stand on the screen before they can jump. One picture is enough for all of them.
  if (news.some(({ what }) => JUMPS.includes(what))) view.draw(town, now, 0, stamp);
  for (const one of news) tell(one, now);
  stepAnnals(now, speed ? rest : 0, stamp);
  view.draw(town, now, speed ? rest : 0, stamp);
  drawCard(now);
  drawSmallMap();
  placeCrossingCard();
  placeBlockCard();
  placeAqueductCard();
  placeDitchCard();
  placeQuarryCard();
  placeFieldNote();
  placeTheatreCard();
  placeShade();
}

/** What you hear. How often a sound may come is decided in sound.ts. */
const SOUNDS: Partial<Record<News['what'], SoundName>> = {
  up: 'up',
  settled: 'up',
  floor: 'floor',
  built: 'built',
  stage: 'built',
  coin: 'coin',
  crack: 'crack',
  deed: 'deed',
  goal: 'goal',
};

/** The month in which each kind of news stopped speed 10, or in which a family that left was in the news. */
const lastNews = new Map<string, number>();
/** Is it more than some months ago that this was news? The same thing again is no news. */
function isNews(kind: string): boolean {
  const month = game.town.month();
  const last = lastNews.get(kind);
  if (last !== undefined && month - last < SAME_NEWS) return false;
  lastNews.set(kind, month);
  return true;
}
// Smoke and flames are one emergency. A player who sped up again has already seen it.
function slowDown() {
  if (game.speed <= 1) return;
  setSpeed(1);
  saySlowed(true);
}
function tellLeft(home: Bld) {
  const { town } = game;
  if (isNews('left')) sayNow(whyLeft(town, home), undefined, tileAt(town, home.x, home.y));
}

/** A home that does this lands on the ground again. */
const JUMPS: News['what'][] = ['up', 'floor', 'move'];
/** Something happened: the picture, the sound and the wall each get their part. */
function tell(news: News, now: number) {
  const { town } = game;
  const { what, id } = news;
  if (JUMPS.includes(what)) view.pop(town, id, now);
  if (isTitle()) return;
  const sound = SOUNDS[what];
  if (sound) play(sound);
  const notice = what === 'notice' ? takeNotice(news.key) : undefined;
  if (notice?.kind === 'important') {
    if (game.speed > 1 && (notice.key === 'fire-smoke' || notice.key === 'fire-burning') && isNews('fire'))
      slowDown();
    hushMusic();
  }
  if (what === 'end' && ask.ruin(town) && game.speed > 1) setSpeed(1);
  const home = what === 'down' ? town.bld(id) : undefined;
  if (home && !home.live) tellLeft(home);
  if (what === 'goal') lightLamps();
}

function refresh() {
  box.guard('refresh', paintPanels);
}
function paintPanels() {
  refreshBar();
  refreshSmallMap();
  refreshGuide();
  refreshTools();
  refreshLenses();
  refreshLedger();
  refreshInfo();
  refreshCard();
  refreshCrossingCard();
  refreshBlockCard();
  showDistrict();
  refreshAqueductCard();
  refreshQuarryCard();
  refreshTheatreCard();
  refreshScreens();
}

function refreshPanels(now: number) {
  paintPanels();
  refreshLate(now);
  hear(sceneNow());
  const speed = speedNow();
  hearMusic({
    people: countPeople(game.town),
    season: today(game.town).season,
    quiet: !speed || speed > NORMAL_SPEED,
    tries: isOpen('settings'),
  });
  if (isTitle()) {
    lookAround(isOpen('fresh') || isOpen('disk'));
    return;
  }
  refreshCards();
  refreshLetter();
  if (watchFight()) return;
  prepareForecast();
  const isCovered = isOpen() || calmFrom > 0;
  ageGoals(now, isCovered);
  ageNotice(now, isCovered || isLedgerOpen() || isNoticeBehind());
  saveEachMonth();
  watchAnnals();
  if (ask.ruin(game.town)) {
    endCalm();
    if (!isOpen('ruin')) {
      closeAllScreens();
      closeLedger();
      january = januaryWay(game.town);
      start = startWay(game.town);
      showRuin(january, start);
    }
    return;
  }
  if (calmFrom) {
    // The player may have opened a screen in the meantime. The card never comes on top of it.
    // Both photos are taken now, so the town of before must have its pictures too. Without them it has no photo.
    const { town, art } = beforeCalm;
    // The complete game only unpacks them, and that takes no tenth of this calm look.
    const isReady = !!globalThis.pageParts?.isWhole || ((!art || art.isReady()) && !waitsForArt());
    const passed = now - calmFrom;
    if ((isReady || passed >= CALM_TIME + LATE_PHOTO) && passed >= CALM_TIME && !isOpen()) {
      afterCalm(isReady ? town : null);
      endCalm();
      playPhrase(1);
      setCalm(false);
    }
    return;
  }
  watchEnd(now);
  watchRank(now);
  watchAim(now);
}

/** A calm look at the whole town, and then this, with the town of before if its photo can be taken. */
function calmDown(now: number, before: Town | null, then: typeof afterCalm) {
  closeCard();
  const { town } = game;
  calmFrom = now;
  beforeCalm = { town: before, art: before ? holdArt(before) : undefined };
  // What does not come has no photo.
  beforeCalm.art?.ready.catch(() => {});
  afterCalm = then;
  closeAllScreens();
  closeLedger();
  setTool('hand');
  closeInfo();
  closeNotice(); // what still waits comes after "Keep building"
  setCalm(true);
  if (view.lens !== 'none') setLens(view.lens);
  glideTo(view, town, middleOfTown(town));
  hushMusic();
  play('end');
}

/** The town has a new rank. The card waits until the hands of the player are free. */
function watchRank(now: number) {
  const { town } = game;
  if (calmFrom || !isCardOwed(town) || isOpen() || isLedgerOpen() || game.drag || game.tool !== 'hand')
    return;
  const last = townAtLastRank(town);
  calmDown(now, last, (before) => {
    showRank(town, last, takePhotos(before, town));
    box.change(() => sawCard(town));
    save();
  });
}

/** What people shall say of this town is true now. */
function watchAim(now: number) {
  const { town } = game;
  if (calmFrom || !aimOwed(town) || isOpen() || isLedgerOpen() || game.drag || game.tool !== 'hand') return;
  // The save of the last card holds the town of the day on which he chose.
  const last = townAtLastRank(town);
  calmDown(now, last, (before) => {
    showAimDone(town, last, takePhotos(before, town));
    box.change(() => sawAim(town));
    rememberRank(town);
    save();
  });
}

/** A scenario was won: the same look, and its own page. True if this town plays one. */
function watchScenario(now: number): boolean {
  const { town } = game;
  const book = bookOf(town);
  if (!book) return false;
  if (book.state !== 'won' || book.reported) return true;
  // Older saves used one place for the last ending across all games.
  if (storage.get('reported') === `${mainSaveOf(town)}-${gameIdOf(town)}`) {
    box.change(() => {
      book.reported = true;
    });
    save();
  } else
    calmDown(now, firstTownOf(town), (before) => {
      showWon(town, before);
      box.change(() => {
        book.reported = true;
      });
      save();
    });
  return true;
}

/** The last goal is reached: a calm look at the town, then the plate. */
function watchEnd(now: number) {
  const { town } = game;
  const { story } = town.state;
  if (watchScenario(now)) return;
  if (!story?.ended) {
    if (story && (reported || storage.get('reported'))) storage.set('reported', '');
    reported = '';
    return;
  }
  const name = `${story.episode}-${story.began}`;
  // Another window may show the same end. A calm view that began here always goes on to the report.
  if (reported === name || storage.get('reported') === name) return;
  calmDown(now, townBefore(town), (before) => {
    reported = name;
    storage.set('reported', name);
    const next = episodeAfter(story.episode);
    if (next && (!('moments' in next) || !endedOnEntry)) write(endSave(story.episode));
    showEnd(takePhotos(before, town));
  });
}

function resumeStory() {
  closeScreen('fresh');
  goOnWith('game');
}

function askNewGame() {
  const { town } = game;
  const letter = letterOfTown(town);
  if (!isTitle() && letter) askScenario(letter);
  else if (!isTitle() && town.state.freePlay) leaveForNew();
  else
    askFresh(
      townToLose,
      episodeWords(1).name,
      storyTown,
      newGame,
      'game',
      isTitle() ? resumeStory : undefined,
    );
}
function askAfterRuin() {
  const { town } = game;
  const letter = letterOfTown(town);
  if (letter) askScenario(letter);
  else if (town.state.freePlay) leaveForNew();
  else askFresh(townToLose, episodeWords(1).name, storyTown, newGame);
}

// ---------- the ways between the screens ----------
onAction({
  continue: () => goOnWith(shownSave()),
  'continue-story': () => goOnWith('game'),
  'back-to-january': (button) => goBack(button.dataset.save as MainSave, button),
  'new-game': () => {
    closeScreen('settings');
    onlyHere(askNewGame);
  },
  'go-on-scenario': (button) => goOnWith(button.dataset.save as MainSave),
  'begin-scenario': (button) => onlyHere(() => askScenario(button.dataset.scenario!), button),
  'ready-town': (button) => fromHere(goToReady, button),
  'play-free': (button) => fromHere(playFree, button),
  'free-play': (button) => goOnWith(button.dataset.save as MainSave),
  'free-fresh': (button) => onlyHere(() => foundTown(button.dataset.map!), button),
  'restart-episode': (button) => fromHere(askEpisodeAgain, button),
  'fresh-after-ruin': (button) => fromHere(askAfterRuin, button),
  'to-title': () => {
    closeScreen('settings');
    if (save()) toTitle();
    else askLeave(toTitle);
  },
  'to-january': function goBack() {
    if (!january || !isStillThere(january, game.town)) return askOnceMore();
    const { town } = january;
    const before = saveThere(mainSaveOf(game.town));
    const again = () => {
      if (saveThere(mainSaveOf(game.town)) === before) goBack();
      // Another window played on. The page of the ruin comes once more and says what is there.
      else closeScreen('ruin');
    };
    if (!isPainted(town, again)) return;
    passSave(game.town, town);
    // He may have given it another name since then.
    const names = game.town.state.freePlay?.names;
    if (town.state.freePlay && names) town.state.freePlay.names = names;
    else delete town.state.freePlay?.names;
    // The cards were read already.
    while (ask.openingCard(town)) town.nextCard();
    enter(town);
    save();
    rememberRank(town);
  },
  'play-here': playHere,
  'next-episode': function goOn(button) {
    const { story, freePlay } = game.town.state;
    if (freePlay?.saga) return fromHere(goThroughDoor, button);
    const book = freePlay?.scenario;
    const after = book?.state === 'won' && scenarioOf(book.id).after;
    const episode = story?.episode ?? (after && after + 1);
    if (!episode) return;
    const next = episodeAfter(episode);
    if (!next) return;
    if ('moments' in next) {
      // The new map has its own save. Keep the town at home and ask before replacing one at the coast.
      const from = { current: game.town, atCount: isOpen('end') && !endedOnEntry };
      const travel = () => askScenario(next.id, from);
      if (save()) onlyHere(travel);
      else askLeave(travel);
      return;
    }
    if (
      !isPainted(
        () => ahead(next.number, game.town),
        () => goOn(button),
      )
    )
      return;
    const begin = () => goOnInto(next.number, game.town);
    if (write(endSave(episode))) begin();
    else askNoReplay(begin);
  },
  'play-episode': (button) => {
    const { number, name, after } = EPISODES[Number(button.dataset.episode)];
    const again = () => {
      const end = readSave(endSave(after!));
      if (!end) return toTitle();
      claimSave(end);
      hold();
      writeSave(endSave(after!), end, []);
      goOnInto(number, end);
    };
    const firstTown = () => {
      const end = after && readSave(endSave(after));
      return end ? ahead(number, end) : after ? null : storyTown();
    };
    onlyHere(
      () => askFresh(townToLose, name, firstTown, after ? again : newGame, 'game', resumeStory),
      button,
    );
  },
});

// ---------- start ----------
Object.assign(commands, {
  closeFind,
  setTool,
  showPlan,
  setSpeed,
  refresh,
  lookNow,
  markSprings,
  firstView: () => {
    firstView();
    mapMoved();
  },
  goToStart,
  toTitle: () => toTitle(),
  /** After a town came from the disk: disk.ts waits for its pictures before it writes anything. */
  openPlace: (name: MainSave) => {
    const town = readSave(name);
    if (!town) return refreshTitle();
    if (isLeft(town)) return askWhere(town, () => commands.openPlace(name));
    if (!isPainted(town, () => commands.openPlace(name))) return;
    hold();
    playsNow(name);
    goOnIn(town);
  },
});
onTitleChange(refreshScreens, refreshPlaces);
watchProblems(() => {
  rest = 0;
  last = performance.now();
});
readSettings();
wireActions(() => play('click'), action);
wireLate(save);
wireDistricts();
wireGreatWorks();
for (const first of ['pointerdown', 'keydown']) addEventListener(first, startSound, { once: true });
await view.start($('stage'));
protectCanvas();
dressWorkshop();
wirePointer(view.app.canvas);
wireKeys();
wireTools();
wireNotices();
wireGoals();
wireLedger();
wireSmallMap();
wireCard();
// A town outside Italy cannot be read before its land is here.
const farMap = lastFarMap();
if (farMap) await bringLand(farMap).catch(() => {});
const first = ownTown();
// The first picture is whole. On a website the last town may still have to come: the title does not wait for it, and it goes on
// coming while the player reads.
if (first) await inTime(first);
toTitle(first);
// The player reads the title, and meanwhile the pictures of free play get ready. So nothing comes late there. On a website nobody
// knows yet if he wants them.
if (globalThis.pageParts?.isWhole) setTimeout(() => loadTheme('free'), 1000);
// What every town needs in its first months comes behind the title. The main button of a new player opens the first episode, and that
// has farms of the old kind.
else setTimeout(() => fetchAhead('soon', ...(first ? [] : (['oldFarms'] as const))), QUIET_TITLE);
setTimeout(prepareLand, 1500);
addEventListener('pagehide', save);
// A browser may let a page sleep that nobody sees. No time passes there, so nothing is lost if it is saved now.
document.addEventListener('visibilitychange', () => document.hidden && save());
// It keeps the lock only if the browser has no room for what is here. Where a later town lies already, it can let go: its own town
// stays on the screen, and "Play here" asks which of the two goes on.
const mayLetGo = () => save() || !ownsSave(game.town);
watchWindows(mayLetGo, () => {
  if (hasLocks() && !isAway()) {
    cleanSets(storage);
    forgetTest(storage);
  }
  if (isTitle() || game.town.isTest) return;
  // It says at once that another window has the town, and it stops saying so as soon as that is over.
  if (savingProblem() || !ownsSave(game.town)) save();
  refresh();
});
// Another window wrote the save: this one says so at once, and not only at the end of the month.
window.addEventListener('storage', (e) => {
  if (e.key === REPORT_KEY) return;
  if (isTitle()) refreshTitle();
  if (e.key?.endsWith(`${mainSaveOf(game.town)}`) && !ownsSave(game.town)) save();
});
view.app.ticker.add(() => frame(performance.now()));
// The title is on the screen first; then there is time for this.
setTimeout(prepareSound, 300);

// For automatic checks, see tools/shot.ts, and tools/check-page.ts.
Object.assign(window, {
  game: {
    get town() {
      return game.town;
    },
    view,
    ask,
    /** The save in which this town goes on. */
    get save() {
      return mainSaveOf(game.town);
    },
    setTool,
    setSpeed,
    setLens,
    buildPlan,
    open,
    frame,
    refresh,
    get tool() {
      return game.tool;
    },
    /** The lists that tools/many.js makes longer. */
    lists: { BUILDINGS, BUILDING_NAMES, GOODS, GOOD_DEFS, GOOD_NAMES, GOOD_ICONS, ROOM, GROUPS },
    /** The words of the cards, so that a test can bring its own. */
    cards,
    /** What the sound hears now. */
    scene: sceneNow,
    isSoundReady,
    soundWork,
    picturedYears,
    /** Names for which art/ has no picture. */
    missing: missingSprites,
    waitsForArt,
    isArtComing,
    bringArt,
    /** What the snow on the great works holds in memory. */
    snowMemory,
  },
});

// The keyboard, when no screen is open. In a screen the browser and screens.ts do the work.

import { box as boxLog } from '../blackbox/box';
import { turnBuildingInHand } from './aim';
import { turnYear } from './annals';
import { aqueductKey } from './aqueductCard';
import { togglePause, turnMap, undo } from './bar';
import { turnBlockInHand } from './blockTool';
import { closeCard, hasCard, meetChosen } from './card';
import { crossingKey } from './crossingCard';
import { ditchKey } from './ditchTool';
import { commands, game, type Tool } from './game';
import { toggleWall } from './guide';
import { askHandbook } from './handbook/game';
import { closeInfo, hasInfo } from './info';
import { closeLedger, isLedgerOpen, isPageOpen, openPage, pageOfKey, toggleLedger } from './ledger';
import { lensesNow, setLens } from './lenses';
import { closeNotice, hasNotice } from './notices';
import { toggleSettings } from './options';
import { copyTool, mapMoved, pointerOnMap } from './pointer';
import { closeScreen, isCalm, isOnTop, isOpen } from './screens';
import { shortcutKey } from './shortcuts';
import { toggleSmallMap } from './smallMap';
import {
  backToToday,
  closeFind,
  FORM_KEY,
  foldPanel,
  hasTool,
  isFinding,
  setTool,
  TOOL_KEYS,
  takeNextForm,
  toggleFind,
  toggleTool,
} from './tools';
import { showItaly } from './tradeMap';
import { nextTrouble } from './troubles';
import { fightKey } from './war/command';

const ZOOM_STEP = 1.2;
/** Pixels that an arrow key moves the map. */
const ARROWS: Record<string, [x: number, y: number]> = {
  arrowleft: [60, 0],
  arrowright: [-60, 0],
  arrowup: [0, 60],
  arrowdown: [0, -60],
};
/** After G there is so much time for the letter of a page, in milliseconds. */
const PAGE_WAIT = 1500;
let pageKeyAt = Number.NEGATIVE_INFINITY;

const toolOfKey = (key: string) => (Object.keys(TOOL_KEYS) as Tool[]).find((tool) => TOOL_KEYS[tool] === key);

/** Escape closes one thing at a time: first the tool in the hand, then the panel. */
function closeTop() {
  if (hasCard()) closeCard();
  else if (game.tool !== 'hand') setTool('hand');
  else if (isFinding()) closeFind();
  else if (isLedgerOpen()) closeLedger();
  else if (hasInfo()) closeInfo();
  else if (hasNotice()) closeNotice();
  else if (game.view.lens !== 'none') setLens(game.view.lens);
  else backToToday();
}

function keyDown(e: KeyboardEvent) {
  const target = e.target instanceof Element ? e.target : document.body;
  const typing =
    target instanceof HTMLInputElement
      ? target.type === 'text' || target.type === 'search'
      : !!target.closest('textarea,[contenteditable]');
  const key = shortcutKey(e, typing, isCalm());
  if (!key) return;
  if (key === '?') {
    e.preventDefault();
    askHandbook();
    return;
  }
  if (isOpen()) {
    // The key that opened a screen also closes it.
    if (key === ',' && isOnTop('settings')) closeScreen('settings');
    if (key === 'j' && isOnTop('italy')) closeScreen('italy');
    if (key === 'd' && isOnTop('wall')) closeScreen('wall');
    return;
  }
  if (fightKey(key, e.code)) {
    e.preventDefault();
    return;
  }
  if (key === ',') return toggleSettings();
  if (key === 'undo') {
    e.preventDefault();
    boxLog.note('action', 'undo');
    boxLog.change(undo);
    return;
  }
  const confirm = () => crossingKey(e) || aqueductKey(e) || ditchKey(e);
  if (key === 'enter' ? boxLog.change(confirm) : confirm()) return;
  const { view } = game;
  const isPageKey = e.timeStamp - pageKeyAt < PAGE_WAIT;
  pageKeyAt = key === 'g' && !isPageKey ? e.timeStamp : Number.NEGATIVE_INFINITY;
  const page = isPageKey && pageOfKey(key);
  if (page) {
    openPage(page);
    return;
  }
  if (key === 'r' && game.tool === 'copy') return turnBlockInHand();
  if (key === 'r' && turnBuildingInHand()) return commands.lookNow();
  const tool = toolOfKey(key);
  if (tool && hasTool(tool)) toggleTool(tool);
  if (key === 'escape') return closeTop();
  // On a button or a switch the space bar presses it.
  if (key === ' ' && !target.closest('button, input')) {
    e.preventDefault();
    if (!e.repeat) togglePause();
    return;
  }
  if (key === 'p') foldPanel();
  if (key === 'j') showItaly();
  if (key === 'l') toggleLedger();
  // A town in which nothing waits says so itself.
  if (key === 'n' && !nextTrouble()) openPage('goals');
  if (key === 'm') toggleSmallMap();
  if (key === 'c') copyTool();
  if (key === 'i') meetChosen(pointerOnMap());
  if (key === FORM_KEY) takeNextForm();
  if (key === 't') {
    e.preventDefault();
    toggleFind();
  }
  if (key === 'home') commands.firstView();
  if (key === 'd') toggleWall();
  if (key === 'q') turnMap(-1);
  if (key === 'e') turnMap(1);
  if (key === '+' || key === '=') view.zoom(ZOOM_STEP);
  if (key === '-') view.zoom(1 / ZOOM_STEP);
  if ('qe+=-'.includes(key)) mapMoved();
  // By the place of the key: on a Belgian or French keyboard the first row gives & and é without Shift.
  const arrow = ARROWS[key];
  // There the sign minus stands in that row too, and without NumLock the pad has arrows. Such a key has done its work.
  const isFree = !arrow && !'+=-'.includes(key);
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
  const lens = digit && lensesNow()[(Number(digit) + 9) % 10];
  if (lens && isFree) setLens(lens);
  // In the annals the years go by, and the map stands still.
  if (arrow?.[0] && isPageOpen('annals')) {
    e.preventDefault();
    turnYear(key === 'arrowleft' ? -1 : 1);
    // In the ledger an arrow goes through the page.
  } else if (arrow && !target.closest('input, #ledger')) {
    view.world.position.set(view.world.x + arrow[0], view.world.y + arrow[1]);
    mapMoved();
  }
}

export function wireKeys() {
  window.addEventListener('keydown', keyDown);
  // A click or a change of focus ends the two-key command, even inside the 1.5 seconds after G.
  const forgetG = () => {
    pageKeyAt = Number.NEGATIVE_INFINITY;
  };
  window.addEventListener('pointerdown', forgetG, true);
  window.addEventListener('focusin', forgetG);
  window.addEventListener('blur', forgetG);
}

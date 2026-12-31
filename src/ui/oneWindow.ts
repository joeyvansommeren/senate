// One window plays, and only that one saves. The browser keeps the lock, and frees it when that window closes or crashes: no
// clock and no sign of life, because a page may sleep for a night. There is one lock for all towns, so that nothing in the
// memory of the browser ever has two writers. Another window can ask for it: then the first one saves and lets go. A browser
// without these locks keeps the older rule in saves.ts: the window that wrote last goes on.
import { storage } from './game';

const LOCK = 'senate-writer';
/** Here a window asks the other one for the lock. */
const ASKS = 'gives';
/** Milliseconds to wait for a window that does not answer. */
const PATIENCE = 2500;

/** This window has the lock. */
let isHeld = false;
let free = () => {};
/** This window shows a town, and another one has the lock. */
let isOut = false;
let tell = () => {};
/** Each question to the browser gets the next number, so that a late answer to an old one does nothing. */
let turn = 0;
/** Ends when the browser has back what this page itself had or asked for. Until then the page would take itself for another
 * window. It never waits for the lock of somebody else. */
let returned: Promise<unknown> = Promise.resolve();

/** Does another window play now? */
export const isAway = () => isOut;
export const hasLocks = () => !!navigator.locks;

export function letGo() {
  turn++;
  free();
  free = () => {};
  [isHeld, isOut] = [false, false];
}
function keep() {
  [isHeld, isOut] = [true, false];
  return new Promise<void>((resolve) => {
    free = resolve;
  });
}
/** This window lost the lock, or never had it. */
function lose() {
  [isHeld, isOut] = [false, true];
  free = () => {};
  tell();
}

/** A town is played in this window now. */
export function hold() {
  if (!hasLocks() || isHeld) return;
  // What the title saw stays true until the browser answers.
  const wasOut = isOut;
  letGo();
  isOut = wasOut;
  const mine = turn;
  void returned.then(() => {
    if (mine === turn) ask({ ifAvailable: true });
  });
}
function ask(options: LockOptions) {
  const mine = turn;
  const request: Promise<unknown> = navigator.locks
    .request(LOCK, options, (lock) => {
      // It is ours for a moment, also if nobody wants it any more.
      if (lock) returned = request;
      if (mine !== turn) return;
      if (lock) {
        const until = keep();
        tell();
        return until;
      }
      lose();
      // It closes one day, or it was this page itself a moment ago.
      ask({});
    })
    .catch(() => {
      // Another window took it.
      if (mine === turn) lose();
    });
  // This question has its answer at once, so the next one can wait for it.
  if (options.ifAvailable) returned = request;
}
/** For the title, which plays nothing: does another window play? Whoever only asked for the lock, and then stayed on the
 * title, lets go again. */
export async function lookAround(isAsking: boolean) {
  if (!hasLocks() || (isHeld && isAsking)) return;
  if (isHeld) letGo();
  const mine = turn;
  await returned;
  if (mine !== turn) return;
  const isIt = await isTaken();
  if (mine === turn && !isHeld) isOut = isIt;
}
async function isTaken() {
  const { held = [] } = await navigator.locks.query();
  return held.some(({ name }) => name === LOCK);
}

/** Asks the other window to save its town and to let go. False if that one cannot save: then it goes on there. */
export async function takeOver(wanted = () => true): Promise<boolean> {
  if (!hasLocks() || isHeld) return true;
  letGo();
  isOut = true;
  const mine = turn;
  const stillWanted = () => mine === turn && wanted();
  // A full browser cannot carry the question. The other window may have what no save has, so it keeps the town.
  if (!storage.set(ASKS, `${Date.now()} ${Math.random()}`) && (await isTaken())) {
    if (mine === turn) lose();
    return false;
  }
  if (!stillWanted()) return false;
  const refused = new AbortController();
  // Until keep takes over, leaving the town cancels the wait too.
  free = () => refused.abort();
  const hear = (e: StorageEvent) => {
    if (e.key?.endsWith(ASKS) && e.newValue === null) refused.abort();
  };
  window.addEventListener('storage', hear);
  const late = setTimeout(() => refused.abort('late'), PATIENCE);
  const request = (options: LockOptions) =>
    new Promise<boolean>((resolve) => {
      const asked: Promise<unknown> = navigator.locks
        .request(LOCK, options, () => {
          returned = asked;
          if (!stillWanted()) return resolve(false);
          const until = keep();
          resolve(true);
          return until;
        })
        .catch(() => {
          if (isHeld && mine === turn) lose();
          resolve(false);
        });
    });
  let isOurs = await request({ signal: refused.signal });
  clearTimeout(late);
  window.removeEventListener('storage', hear);
  if (!stillWanted()) return false;
  // Nobody answered: that window sleeps or hangs. What it saved last is there.
  if (!isOurs && refused.signal.reason === 'late') isOurs = await request({ steal: true });
  else if (!isOurs) lose();
  return isOurs;
}

/** "save" writes the town of this window. "changed" comes when the lock was lost or found again. */
export function watchWindows(save: () => boolean, changed: () => void) {
  tell = changed;
  window.addEventListener('storage', (e) => {
    if (!e.key?.endsWith(ASKS) || !e.newValue || !isHeld) return;
    // It keeps what only this window has.
    if (!save()) return storage.remove(ASKS);
    letGo();
    lose();
    // The other one may only have looked.
    ask({});
  });
}

/** Before a new town begins, the other window saves what it has and lets go. If it cannot, the new town begins without a save,
 * and says so. */
export function onlyHere(begin: () => void, button?: Pick<Node, 'isConnected'>) {
  if (!isAway()) return begin();
  const open = () => !button || button.isConnected;
  const answer = takeOver(open);
  const mine = turn;
  void answer.then(() => {
    // Another click or a closed sheet cancels this start, even if the other window saved.
    if (mine === turn && open()) begin();
  });
}

import { BOOK } from '../../data/handbook/reader';
import { piecesOf } from '../../sim/beautyLayout';
import { crossingsOf } from '../../sim/crossingLine';
import type { Bld, Good } from '../../sim/types';
import { cardSubject, closeCard } from '../card';
import { onAction } from '../dom';
import { commands, game } from '../game';
import { showInfo, walkWith } from '../info';
import { closeLedger } from '../ledger';
import { showBuilding, showPlace } from '../look';
import { closeScreen, isOpen, showScreen } from '../screens';
import { hear } from '../talk';
import { closeDrawer } from '../tools';
import { readBook } from './reader';
import { bookRules } from './rules';
import { buildingTopic, toolTopic, walkerTopic } from './topics';

let reader: ReturnType<typeof readBook> | undefined;
function close() {
  reader = undefined;
  closeScreen('handbook');
}
function toMap() {
  close();
  closeCard();
  closeLedger();
  closeDrawer();
  commands.setTool('hand');
}

const examples: Record<string, string> = {
  first: 'family',
  'first-free': 'family',
  growth: 'plot',
  signs: 'plot',
  quiet: 'plot',
  families: 'plot',
  fields: 'farmhouse',
  water: 'well',
  rounds: 'food',
  food: 'food',
  carts: 'store',
  fire: 'watch',
  shows: 'theatre',
  trade: 'quay',
  hole: 'granary',
  lamp: 'quay',
  ditches: 'pump',
  quarry: 'quarry',
};
/** Offer a visit only when the town has this thing. The clock stands still for the entire visit to the book. */
function showFor(id: string) {
  const { town, view } = game;
  const met = cardSubject();
  const match = (b: Bld) =>
    buildingTopic(b) === id ||
    b.kind === examples[id] ||
    `b-${b.kind}` === id ||
    (id.startsWith('g-') && (b.stock[id.slice(2) as Good] ?? 0) > 0);
  const current = town.bld(met?.is === 'building' ? met.id : view.chosen.bld);
  const b = current && match(current) ? current : town.state.blds.find(match);
  if (b)
    return () => {
      toMap();
      view.chosen = { bld: b.id };
      showInfo();
      showBuilding(b);
    };
  const who = met?.is === 'person' ? met.id : (view.chosen.walker ?? view.follow?.walker);
  const person = town.state.walkers.find((w) => w.id === who);
  const walker =
    person && walkerTopic(person) === id
      ? person
      : id.startsWith('p-')
        ? town.state.walkers.find((w) => walkerTopic(w) === id)
        : undefined;
  if (walker)
    return () => {
      toMap();
      view.chosen = {};
      showPlace(walker.path[Math.min(walker.i, walker.path.length - 1)]);
      walkWith(walker.id, hear(walker.id, 0)!.thought.says);
    };
  const pieces = piecesOf(town).filter((p) => `o-${p.kind}` === id);
  const bridges = crossingsOf(town).filter((c) => `x-${c.kind}` === id);
  const piece = pieces.find((p) => p.id === (met?.is === 'piece' ? met.id : view.chosen.piece)) ?? pieces[0];
  const bridge =
    bridges.find((c) => c.id === (met?.is === 'crossing' ? met.id : view.chosen.crossing)) ?? bridges[0];
  const place = met?.is === 'thing' && id === `t-${met.what}` ? met.tile : undefined;
  const tile =
    piece?.tile ?? bridge?.from ?? place ?? (id === 't-gate' || id === 'streets' ? town.map.gate : undefined);
  if (tile !== undefined)
    return () => {
      toMap();
      view.chosen = piece ? { piece: piece.id } : bridge ? { crossing: bridge.id } : {};
      showInfo();
      showPlace(tile);
    };
}

function openBook(topic: string) {
  if (isOpen('handbook')) return;
  const canVisit = !isOpen();
  showScreen({
    id: 'handbook',
    label: BOOK.name,
    stopsClock: true,
    escape: close,
    light: true,
    html: () => '<div class="book"></div>',
  });
  const root = document.querySelector<HTMLElement>('#screen-handbook .book')!;
  const rules = isOpen('title') ? undefined : bookRules(game.town);
  reader = readBook(root, topic, { rules, showFor: (id) => (canVisit ? showFor(id) : undefined) });
}

/** Use the same destination as the visible question mark, including the card of someone who has walked on. */
export function askHandbook() {
  const top = [...document.querySelectorAll('dialog[open]')].at(-1);
  const panel = top ?? document.querySelector('#card.open, #ledger:not([hidden]), #info:not([hidden])');
  const topic = panel?.querySelector<HTMLElement>('.book-help')?.dataset.topic;
  openBook(topic ?? (top ? 'contents' : toolTopic(game.tool)));
}
onAction({
  handbook: (button) => openBook(button.dataset.topic ?? 'contents'),
  'book-fold': () => reader?.fold(),
  'book-page': (button) => reader?.go(button.dataset.id!),
  'book-back': () => reader?.back(),
  'book-forward': () => reader?.forward(),
  'book-show': () => reader?.show(),
  'book-close': close,
});

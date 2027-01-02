// The panel about the thing that you click on: a home, a building, a great work, a round or a person.
import { isGreat } from '../data/greatWorks';
import { CLOSE, WALK_ALONG } from '../data/text';
import { FACT } from '../data/text/screen';
import { isWarKind } from '../data/war/pieces';
import { crossingsOf } from '../sim/crossingLine';
import { ruinAt } from '../sim/ruins';
import type { Bld } from '../sim/types';
import { screenRectOf } from '../view/buildings';
import { onScreen, placeOf } from '../view/meet';
import { councilStone } from './council';
import { crossingHtml, forgetMending } from './crossingPanel';
import { ditchHtml, ditchUnder } from './ditchPanel';
import { $, html, onAction, paint, setHidden } from './dom';
import { houseHtml, houseNote } from './elite';
import { chosenRuin, ruinHtml } from './fire';
import { game, redrawMarks } from './game';
import { buildingTopic, helpButton, walkerTopic } from './handbook/topics';
import { causeOf, homeHtml, homeTitle, problemOf } from './home';
import { svg } from './icons';
import { closeLedger } from './ledger';
import { freeMiddle, freeWork, showBuilding } from './look';
import { forgetOrder } from './orders';
import { basketHtml } from './pedlar';
import { pumpHtml } from './pumpPanel';
import { roundHtml } from './round';
import { slipHtml } from './slip';
import { tentsSay } from './speech';
import { chosenPiece, pieceHtml } from './surroundings';
import { hear } from './talk';
import { forgetTheatre, theatreHtml } from './theatre';
import { closeFind, nameOf } from './tools';
import { beginTour, tourHtml } from './troubles';
import { warBuildingHtml } from './war/shop';
import { chosenWall, wallHtml } from './war/wallPanel';
import { forgetWork, workHtml } from './work';
import { forgetRefusal, workplaceHtml } from './workplace';

/** What the person said that you clicked on. */
let quote = '';
/** The id of the one who said it. */
let speaker = 0;
/** Which line of his meeting it was. */
let turn = 0;
const isThere = () => game.town.state.walkers.some((w) => w.id === speaker);
function walkAlong() {
  if (isThere()) {
    // Only his sentence stays: a round would lay the whole town flat, and there is a street to look at.
    game.view.chosen = {};
    redrawMarks();
    refreshInfo();
    game.view.walkAlong(speaker, freeMiddle());
  }
  refreshInfo();
}

/** From the card of somebody: his sentence stays in the panel, with the button that ends the walk. */
export function walkWith(walker: number, says: string, line = 0) {
  showInfo(says);
  speaker = walker;
  turn = line;
  walkAlong();
}

/** Chooses what is at this point of the screen: first people, then buildings, then the round on a street. */
export function chooseAt(screenX: number, screenY: number) {
  const { town, view } = game;
  closeLedger();
  closeFind();
  const walker = view.walkerUnder(town, screenX, screenY);
  if (walker) {
    // The second click on somebody walks along with him.
    if (walker.id === speaker && quote) {
      walkAlong();
      return;
    }
    view.chosen = { walker: walker.id, bld: walker.bld, beat: walker.beat };
    showInfo(hear(walker.id, 0)?.thought.says);
    speaker = walker.id;
    refreshInfo();
    return;
  }
  const b = view.buildingUnder(town, screenX, screenY);
  const onCrossing = view.crossingUnder(town, screenX, screenY);
  const tile = view.tileUnder(town, screenX, screenY);
  // What stands before a bridge hides it. On a street the round comes first, because its paving is a piece too.
  const piece = b ? undefined : view.pieceUnder(town, screenX, screenY);
  const crossing = b || piece ? undefined : onCrossing;
  const wall = b ? undefined : view.wallUnder(town, screenX, screenY);
  const ruin = b || tile < 0 ? undefined : ruinAt(town, tile);
  const beat = !b && !onCrossing && tile >= 0 && town.state.roads[tile] ? beatOn(tile) : undefined;
  view.chosen = {};
  if (b) view.chosen.bld = b.id;
  else if (ruin) view.chosen.ruin = ruin.id;
  else if (wall) view.chosen.wall = wall.id;
  else if (crossing) view.chosen.crossing = crossing.id;
  else if (beat) view.chosen.beat = beat.id;
  else if (piece) view.chosen.piece = piece.id;
  else if (tile >= 0) view.chosen.ditch = ditchUnder(tile);
  // The family speaks for itself.
  showInfo(ruin?.floors ? tentsSay(ruin) : '');
}
const beatOn = (tile: number) => game.town.state.beats.find((beat) => beat.tiles.includes(tile));

/** Shows the chosen thing, or closes the panel if nothing is chosen. "tour" is the way past all places with the same
 * trouble, see troubles.ts. */
export function showInfo(says = '', tour: Parameters<typeof beginTour>[0] = null) {
  quote = says;
  speaker = 0;
  turn = 0;
  game.view.follow = undefined;
  game.view.proposed = undefined;
  beginTour(tour);
  if (Object.keys(game.view.chosen).length) closeLedger();
  // "Redraw" is about the round on the panel.
  if (game.redraw !== game.view.chosen.beat) game.redraw = null;
  forgetWork();
  forgetTheatre();
  forgetRefusal();
  forgetOrder();
  forgetMending();
  redrawMarks();
  refreshInfo();
  $('info').scrollTop = 0;
  chooseSide();
  const work = game.town.bld(game.view.chosen.bld);
  if (work && isGreat(work.kind)) freeWork(work);
}

/** The panel opens on the right. If it would cover the thing that it is about, it opens beside the guide. */
function chooseSide() {
  const { town, view } = game;
  const box = $('info');
  const b = town.bld(view.chosen.bld);
  box.classList.remove('left');
  // A great work can span 640 pixels. Keep the whole width between its sheet and the guide.
  const large = !!b && !view.chosen.walker && isGreat(b.kind);
  box.classList.toggle('monument', large);
  if (box.hidden || large || innerWidth <= 1000) return;
  const person = view.chosen.walker && placeOf(view, town, { is: 'person', id: view.chosen.walker });
  const thing = person ? onScreen(view, person.rect) : b && screenRectOf(view, town, b);
  if (!thing) return;
  const covered = () => {
    const panel = box.getBoundingClientRect();
    const wide = Math.min(panel.right, thing.right) - Math.max(panel.left, thing.left);
    const high = Math.min(panel.bottom, thing.bottom) - Math.max(panel.top, thing.top);
    return Math.max(0, wide) * Math.max(0, high);
  };
  const onRight = covered();
  if (!onRight) return;
  box.classList.add('left');
  if (covered() >= onRight) box.classList.remove('left');
}
export function closeInfo() {
  game.view.chosen = {};
  showInfo();
}
export const hasInfo = () => !$('info').hidden;

export function refreshInfo() {
  const { town, view } = game;
  const b = town.bld(view.chosen.bld);
  const beat = town.state.beats.find((o) => o.id === view.chosen.beat);
  const crossing = crossingsOf(town).find((o) => o.id === view.chosen.crossing);
  const wall = chosenWall();
  const piece = chosenPiece();
  const id = (b ?? crossing ?? piece)?.id;
  const ruin = chosenRuin();
  const ditch = ditchHtml();
  const box = $('info');
  setHidden(box, !b && !beat && !crossing && !wall && !piece && !ruin && !ditch && !quote);
  if (box.hidden) return;
  // When the trouble is over while he is still here, he says what is true now.
  if (speaker && quote) quote = hear(speaker, turn, quote)?.thought.says ?? quote;
  const person = quote && town.state.walkers.find((w) => w.id === (view.chosen.walker ?? speaker));
  const topic = person
    ? walkerTopic(person)
    : b
      ? buildingTopic(b)
      : beat
        ? 'rounds'
        : crossing
          ? `x-${crossing.kind}`
          : wall
            ? 'walls'
            : piece
              ? `o-${piece.kind}`
              : ruin
                ? 'fire'
                : ditch
                  ? 'ditches'
                  : 'contents';
  paint(
    box,
    html(
      `<div data-key="${[b, beat, crossing, wall, piece, ruin].map((one) => one?.id ?? '').join('-')}${ditch && view.chosen.ditch}">`,
      quote && `<blockquote>${quote}</blockquote>`,
      quote && isThere() && walkButton(),
      person && person.job === 'pedlar' && basketHtml(),
      b && buildingHtml(b),
      beat && b?.kind !== 'plot' && roundHtml(beat),
      crossing && crossingHtml(crossing),
      wall && wallHtml(wall),
      piece && pieceHtml(piece),
      id !== undefined && councilStone(id),
      ruin && ruinHtml(ruin),
      ditch,
      tourHtml(b?.id),
      '</div>',
      `<button class="flat back" data-do="close-info">${svg('back', 16)}${FACT.back}</button>`,
      helpButton(topic),
      `<button class="flat icon close" data-do="close-info" aria-label="${CLOSE}">${svg('close')}</button>`,
    ),
  );
}
/** The same as a second click, for who does not know it. */
function walkButton() {
  const isWalking = !!game.view.follow;
  return `<button data-do="walk-along" aria-pressed="${isWalking}">${isWalking ? WALK_ALONG.stay : WALK_ALONG.go}</button>`;
}
function buildingHtml(b: Bld) {
  if (b.kind === 'plot') return homeHtml(b);
  if (b.kind === 'elite') return houseHtml(b);
  if (b.kind === 'pump') return pumpHtml(b);
  if (b.kind === 'theatre') return theatreHtml(b);
  if (isWarKind(b.kind)) return warBuildingHtml(b);
  if (b.kind === 'slip') return slipHtml(b);
  return b.work ? workHtml(b) : workplaceHtml(b);
}

/** One line for the note beside the pointer. Empty if there is nothing to say. */
export function shortNote(b: Bld) {
  if (b.kind === 'plot') return `${homeTitle(b)}. ${causeOf(b).text}`;
  if (b.kind === 'elite') return houseNote(b);
  const problem = b.work && !b.work.running ? '' : problemOf(b);
  return `${nameOf(b.kind)}${problem && `. ${problem}`}`;
}

onAction({
  'close-info': closeInfo,
  'walk-along': () => {
    if (!game.view.follow) walkAlong();
    else {
      game.view.follow = undefined;
      refreshInfo();
    }
  },
  'show-building': (button) => {
    const b = game.town.bld(Number(button.dataset.id));
    if (!b) return;
    game.view.chosen = { bld: b.id };
    showInfo();
    showBuilding(b);
  },
});

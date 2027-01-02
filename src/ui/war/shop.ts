// The panels of the four buildings: what a shop makes and what it waits for, what lies in the armoury, and who drills.
import { BUILDING_NAMES, GOOD_NAMES, loadCount, WORKPLACE } from '../../data/text';
import { FLEET_WORDS } from '../../data/text/ships';
import { PIECE_LINES, PIECE_NAMES, SIGN_NAMES, UNIT_NAMES, WAR_WORDS } from '../../data/text/war';
import { LOTS, PIECES_OF_ARMS, piecesBy } from '../../data/war/pieces';
import { MONTH } from '../../data/year';
import { jobsOf } from '../../sim/staff';
import type { Bld, Good } from '../../sim/types';
import { isShop, roomForPieces } from '../../sim/war/armoury';
import { drilling, drillLeft, warOf } from '../../sim/war/book';
import { html } from '../dom';
import { game } from '../game';
import { svg } from '../icons';
import { pauseButton, stateLine } from '../workplace';
import { fleetHtml } from './fleet';

export function warBuildingHtml(b: Bld) {
  const { town } = game;
  const jobs = jobsOf(town, b);
  return html(
    `<h1>${BUILDING_NAMES[b.kind]}</h1>`,
    stateLine(b, isShop(b) && b.lot ? WAR_WORDS.making(b.lot) : WORKPLACE.works),
    `<table><tbody>${jobs ? row(WORKPLACE.hands, WORKPLACE.handsNow(b.staffed ? jobs : 0, jobs)) : ''}${isShop(b) ? lotRows(b) : b.kind === 'armoury' ? stockRows() : b.kind === 'drillfield' ? drillRows() : ''}</tbody></table>`,
    b.kind === 'shipshed' && !b.site && (fleetHtml(b.id) || `<p class="dim">${FLEET_WORDS.empty}</p>`),
    ...piecesBy(b.kind).map((piece) => `<p class="dim">${PIECE_NAMES[piece]}: ${PIECE_LINES[piece]}.</p>`),
    `<div class="buttons"><button data-do="page" data-page="defence">${WAR_WORDS.toPage}${svg('next', 16)}</button>${pauseButton(b)}</div>`,
  );
}
const row = (name: string, value: string) =>
  `<tr><th scope="row">${name}</th><td class="end">${value}</td></tr>`;
function lotRows(b: Bld) {
  if (!b.lot || !b.work) return '';
  const { goods, months } = LOTS[b.lot];
  const done = Math.round(100 * (1 - b.work.ticksLeft / (months * MONTH)));
  return html(
    ...(Object.entries(goods) as [Good, number][]).map(([good, units]) =>
      row(GOOD_NAMES[good], WAR_WORDS.ofLoads(loadCount(b.work!.got[good] ?? 0), loadCount(units))),
    ),
    row(WAR_WORDS.making(b.lot), WAR_WORDS.done(done)),
  );
}
function stockRows() {
  const { town } = game;
  const book = warOf(town);
  if (!book) return '';
  const room = roomForPieces(town);
  return PIECES_OF_ARMS.map((piece) => {
    const held = book.bands.reduce((sum, { arms }) => sum + (arms[piece] ?? 0), 0);
    return row(PIECE_NAMES[piece], WAR_WORDS.ofRoom(book.pieces[piece] + held, room));
  }).join('');
}
function drillRows() {
  return drilling(game.town)
    .map((band) =>
      row(`${SIGN_NAMES[band.sign]}, ${UNIT_NAMES[band.unit]}`, WAR_WORDS.page.drill(drillLeft(band))),
    )
    .join('');
}

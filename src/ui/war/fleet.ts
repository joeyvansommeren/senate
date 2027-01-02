// The ships of war in a panel: what each of them waits for, and the one thing that the player says about her. The shed shows its own ships,
// and the page Defence all of them.
import { HULLS } from '../../data/hulls';
import { FLEET_WORDS, SHIP_NAMES } from '../../data/text/ships';
import { WAR_SHIPS } from '../../data/war/ships';
import { setGuard, shipWait, type WarShip, warShips } from '../../sim/war/fleet';
import { html, onAction } from '../dom';
import { commands, game } from '../game';
import { mark } from '../icons';

const { waits, ready, guard, setGuard: guardEach, costs, title } = FLEET_WORDS;
function stateOf(ship: WarShip) {
  const wait = shipWait(game.town, ship);
  if (wait === 'marines') return waits.marines(WAR_SHIPS[ship.kind].marines);
  return wait ? waits[wait] : ship.guard ? guard : ready;
}
function rowOf(ship: WarShip) {
  const isWell = !shipWait(game.town, ship);
  return html(
    `<li class="${isWell ? 'done' : ''}" data-key="ship-${ship.id}">${mark(isWell ? 'done' : 'open')}<span>${SHIP_NAMES[ship.kind]}<small>${stateOf(ship)}</small></span>`,
    `<label title="${costs(HULLS[ship.kind].crew)}"><input type="checkbox" data-change="ship-guard" data-id="${ship.id}"${ship.guard ? ' checked' : ''}>${guardEach}</label></li>`,
  );
}
/** "home": only the ships of this shed. */
export function fleetHtml(home?: number): string {
  const ships = warShips(game.town).filter((ship) => home === undefined || ship.home === home);
  if (!ships.length) return '';
  return `<section class="ships" data-key="fleet"><h2>${title}</h2><ul class="marks">${ships.map(rowOf).join('')}</ul></section>`;
}
onAction({
  'ship-guard': (input) => {
    const { dataset, checked } = input as HTMLInputElement;
    setGuard(game.town, Number(dataset.id), checked);
    commands.refresh();
  },
});

// The brush for a district: a small panel with its name, and the ground that the player drags over.
import { box as boxLog } from '../blackbox/box';
import { DISTRICT_NAME_LENGTH } from '../data/districts';
import { QUARTER as words } from '../data/text/blocks';
import { districtsOf, nameDistrict, nextName, suggestDistrict } from '../sim/districts';
import { inside, tileAt, tilesOf, xyOf } from '../sim/ground';
import type { District } from '../sim/types';
import { $, asText, html, onAction, setHidden } from './dom';
import { commands, game, redrawMarks } from './game';
import { openPage } from './ledger';
import { showPlace } from './look';

let ground = new Set<number>();
let taken = new Set<number>();
/** The district that gets another name or other ground. */
let old: District | undefined;
let last = -1;

/** The row that is open on the page, by the name of its district: a change of the ground makes another object of it. */
export const row: { open?: string } = {};

export function clearDistrict() {
  setHidden($('district'), true);
  game.view.quarters = [];
  last = -1;
  old = undefined;
  ground.clear();
  taken.clear();
}

/** False if the game has nothing to propose. */
export function beginDistrict({ old: before, suggests }: { old?: District; suggests?: boolean }): boolean {
  const { town } = game;
  const tiles = suggests ? suggestDistrict(town) : (before?.tiles ?? []);
  if (suggests && !tiles.length) return false;
  commands.setTool('district');
  old = before;
  ground = new Set(tiles);
  // The others stand on the map with their names, so that nobody draws over them.
  const others = districtsOf(town).filter((district) => district !== before);
  game.view.quarters = others;
  taken = new Set(others.flatMap((district) => district.tiles));
  const panel = $('district');
  panel.hidden = false;
  panel.innerHTML = html(
    `<label for="district-name">${words.name}</label>`,
    `<input type="text" id="district-name" maxlength="${DISTRICT_NAME_LENGTH}" value="${asText(before?.name ?? nextName(town))}">`,
    `<p>${words.brush}</p><p role="status"></p>`,
    `<div class="buttons"><button class="main" data-do="save-district">${words.save}</button>`,
    `<button data-do="cancel-district">${words.cancel}</button></div>`,
  );
  $('district-name').onkeydown = (e) => {
    if (e.isComposing || e.repeat) return;
    if (e.key === 'Enter') boxLog.change(save);
    if (e.key === 'Escape') commands.setTool('hand');
  };
  if (tiles.length) showPlace(middleOf(tiles));
  showGround();
  return true;
}
/** The tile nearest to the middle of the ground. */
export function middleOf(tiles: number[]) {
  const places = tiles.map((tile) => xyOf(game.town, tile));
  const sum = (side: 0 | 1) => places.reduce((all, place) => all + place[side], 0) / places.length;
  const [x, y] = [sum(0), sum(1)];
  const far = (i: number) => Math.hypot(places[i][0] - x, places[i][1] - y);
  return tiles[places.map((_, i) => i).reduce((a, b) => (far(b) < far(a) ? b : a))];
}

function showGround() {
  const { town, view } = game;
  view.hints.better = [...ground];
  const homes = town.state.blds.filter((b) => b.kind === 'plot' && ground.has(tileAt(town, b.x, b.y)));
  $('district').querySelector('[role=status]')!.textContent = words.tiles(homes.length);
  redrawMarks();
}

export const districtTaken = (tile: number) => taken.has(tile);
export function paintDistrict(tile: number, erase?: boolean) {
  if (erase === undefined) {
    last = -1;
    game.view.hints.better = [...ground];
    return;
  }
  const { town } = game;
  const [x, y] = xyOf(town, last < 0 ? tile : last);
  const [u, v] = xyOf(town, tile);
  const steps = Math.max(1, Math.abs(x - u), Math.abs(y - v));
  // Fill the gap between pointer samples. A whole roof goes with the brush.
  for (let i = 1; i <= steps; i++) {
    const a = x + Math.round(((u - x) * i) / steps),
      b = y + Math.round(((v - y) * i) / steps);
    for (let j = b - 1; j <= b + 1; j++)
      for (let k = a - 1; k <= a + 1; k++) {
        if (!inside(town, k, j)) continue;
        const at = tileAt(town, k, j);
        const building = town.bld(town.buildingAt[at]);
        const tiles = building ? tilesOf(town, building) : [at];
        if (tiles.some((n) => taken.has(n))) continue;
        for (const n of tiles)
          if (erase) ground.delete(n);
          else ground.add(n);
      }
  }
  last = tile;
  showGround();
}
export function endPaint() {
  last = -1;
}

function save() {
  const name = ($('district-name') as HTMLInputElement).value;
  const problem = nameDistrict(game.town, name, ground, old);
  if (problem) {
    $('district').querySelector('[role=status]')!.textContent = problem;
    return;
  }
  // What he just made is what he wants to see.
  row.open = name.trim().normalize();
  commands.setTool('hand');
  openPage('districts');
}

onAction({
  'cancel-district': () => commands.setTool('hand'),
  'save-district': save,
});

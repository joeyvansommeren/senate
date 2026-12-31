// The panel about a ditch or a field trough: how much water it has now, and who drinks from it.
import { CROPS, PUMP } from '../data/fields';
import { CROP_NAMES, FIELD_TOOL } from '../data/text/fields';
import { FIELD_LINES, FIELD_NAMES, DITCH_PANEL as words } from '../data/text/fieldWater';
import { today } from '../sim/calendar';
import { cropsOn } from '../sim/ditchCrops';
import { removeDitch, waterNow } from '../sim/ditches';
import { cutAt } from '../sim/ditchLine';
import { planOf, waterLayout } from '../sim/irrigation';
import type { Ditch } from '../sim/types';
import { html, onAction } from './dom';
import { game } from './game';
import { svg } from './icons';
import { closeInfo } from './info';
import { play } from './sound';
import { hasTool } from './tools';

/** The name of what lies on this tile for view.chosen: the first tile of a ditch, or the trough itself. */
export function ditchUnder(tile: number): number | undefined {
  const { town } = game;
  if (planOf(town).troughs.includes(tile)) return tile;
  return cutAt(town, tile)?.line.tiles[0];
}

const row = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
const removeButton = (tile: number) =>
  `<button data-do="remove-ditch" data-tile="${tile}">${words.remove}</button>`;

/** Empty when no ditch is chosen, or when it is gone. */
export function ditchHtml(): string {
  const { town, view } = game;
  const tile = view.chosen.ditch;
  if (tile === undefined) return '';
  if (planOf(town).troughs.includes(tile)) return troughHtml(tile);
  const line = cutAt(town, tile)?.line;
  return line ? lineHtml(line) : '';
}

/** What this water does for the crops of the farmhouses, one row for each crop. */
export function cropRows(line: Ditch): string {
  const { town } = game;
  const crops = cropsOn(town, line);
  if (crops.length)
    return html(
      '<dl>',
      ...crops.map(({ crop, tiles, units }) =>
        row(words.crop(CROP_NAMES[crop], tiles), (CROPS[crop].isPicked ? words.all : words.more)(units)),
      ),
      '</dl>',
    );
  return html(
    `<p>${words.noCrop}</p>`,
    hasTool('field') &&
      `<button class="main" data-do="take" data-tool="field">${svg('field')}${FIELD_TOOL.lay}</button>`,
  );
}

/** Why no water comes in, and the way to the wheel if that is the cause. */
function dryHtml(line: Ditch) {
  if (line.pump === undefined) return `<p class="state warn">${words.dry}</p>`;
  const { town } = game;
  const wheel = town.bld(town.buildingAt[line.source]);
  if (wheel?.kind !== 'pump')
    return html(
      `<p class="state warn">${words.gone}</p>`,
      `<button data-do="show-place" data-place="${line.tiles[0]}">${svg('pin')}${words.wheel}</button>`,
    );
  const isResting = !PUMP.months.includes(today(town).month);
  if (isResting) return `<p class="state">${svg('wait', 16)}${words.rests}</p>`;
  return html(
    `<p class="state warn">${words.still}</p>`,
    `<button data-do="show-building" data-id="${wheel.id}">${svg('pin')}${words.wheel}</button>`,
  );
}

function lineHtml(line: Ditch) {
  const { town } = game;
  const troughs = waterLayout(town).lines.find((one) => one.line === line)?.troughs.length ?? 0;
  const isFull = waterNow(town).intakes.some((one) => one.line === line && one.supply);
  return html(
    `<h1>${FIELD_NAMES.ditch}</h1>`,
    isFull ? `<p class="state">${svg('water', 16)}${words.full}</p>` : dryHtml(line),
    troughs > 0 && `<dl>${row(words.troughs(troughs), words.flock)}</dl>`,
    cropRows(line),
    `<div class="buttons">${removeButton(line.tiles[0])}</div>`,
  );
}
function troughHtml(tile: number) {
  const { town } = game;
  const isFull = waterNow(town).troughs.has(tile);
  return html(
    `<h1>${FIELD_NAMES.fieldTrough}</h1>`,
    `<p class="state${isFull ? '' : ' warn'}">${isFull ? svg('water', 16) : ''}${isFull ? words.troughFull : words.troughDry}</p>`,
    `<p>${FIELD_LINES.fieldTrough}</p>`,
    `<div class="buttons">${removeButton(tile)}</div>`,
  );
}

onAction({
  'remove-ditch': (button) => {
    const { town } = game;
    if (!removeDitch(town, Number(button.dataset.tile))) return;
    play('remove');
    closeInfo();
  },
});

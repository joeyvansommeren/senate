// The panel of a farmhouse: its year, what grows there and what that gives, and how many hands are still free.
import { CROPS, FIELD_CROPS, FIELDS } from '../data/fields';
import { CROP_NAMES, FIELD_TOOL as words } from '../data/text/fields';
import { RIVER_WORDS } from '../data/text/weather';
import { farmYear, fieldAt, fieldsOf, harvestOf } from '../sim/fields';
import { mudOn } from '../sim/flood';
import type { Bld, FieldCrop } from '../sim/types';
import { html } from './dom';
import { inHalves, monthsOfFarm, yearHtml } from './farmYear';
import { cropPicture } from './fieldTool';
import { game } from './game';

const row = (name: string, value: string, picture = '', why = '') =>
  `<div><dt>${picture}<span>${name}${why && `<small>${why}</small>`}</span></dt><dd>${value}</dd></div>`;

/** The goods of its crops. */
export const growsOn = (b: Bld) =>
  new Set(fieldsOf(game.town, b.id).map((tile) => CROPS[fieldAt(game.town, tile)!.crop].good));

export function farmHtml(b: Bld): string {
  const { town } = game;
  const tiles = fieldsOf(town, b.id);
  const year = farmYear(town, b.id);
  const own = (crop: FieldCrop) => tiles.filter((tile) => fieldAt(town, tile)?.crop === crop);
  const harvest = harvestOf(town, b.id);
  const most = Math.max(...year.map(({ helpers }) => helpers));
  const busiest = year.find(({ helpers }) => helpers === most)!;
  const free = FIELDS.most - tiles.length;
  const muddy = tiles.filter((tile) => mudOn(town, tile) > 1).length;
  return html(
    yearHtml(monthsOfFarm(year)),
    '<dl class="crops">',
    // What this town can really bring in, and the reason when that is far less than the land gives.
    ...FIELD_CROPS.flatMap((crop) => harvest.filter((one) => one.crop === crop)).map(
      ({ crop, brings, dry, lacks }) =>
        row(
          words.crop(CROP_NAMES[crop], own(crop).length),
          inHalves(dry ?? brings),
          cropPicture(crop),
          dry !== undefined ? words.lacks.rain : lacks && words.lacks[lacks],
        ),
    ),
    muddy > 0 && row(RIVER_WORDS.mud, RIVER_WORDS.more(muddy)),
    row(words.free, words.forTiles(free)),
    most > 0 && row(words.helpers(busiest.month), words.people(most)),
    '</dl>',
    free > 0 && `<button class="main" data-do="lay-fields" data-id="${b.id}">${words.lay}</button>`,
  );
}

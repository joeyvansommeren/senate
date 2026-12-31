// The panel of a wine press or an olive press: its year, the next harvest, the jars, the age of its plants and its free hands.
import { LOAD } from '../data/goods';
import { FIELD_TOOL } from '../data/text/fields';
import { PLANT_NAMES, GROVE_TOOL as words } from '../data/text/vines';
import { PLANTS } from '../data/vines';
import { groveAt, nextHarvest, plantOf, plantsOf, roomOfPress, yearsOf } from '../sim/groves';
import type { Bld } from '../sim/types';
import { html } from './dom';
import { inHalves, yearHtml } from './farmYear';
import { game } from './game';
import { plantPicture, usualYear, whenIn, yearOfPress } from './groveTool';

const row = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;

export function pressHtml(b: Bld): string {
  const { town } = game;
  const plant = plantOf(b);
  const tiles = plantsOf(town, b.id);
  const free = roomOfPress(town, b.id);
  // The oldest one bears first.
  const oldest = [...tiles].sort((one, two) => groveAt(town, one)!.since - groveAt(town, two)!.since)[0];
  const harvest = nextHarvest(town, b);
  const jars = b.press?.jars ?? 0;
  return html(
    yearHtml(tiles.length ? yearOfPress(b) : usualYear(plant)),
    `<p>${words.people[plant]}</p>`,
    '<dl class="crops">',
    row(
      `${plantPicture(plant)}<span>${PLANT_NAMES[plant]}</span>`,
      FIELD_TOOL.count(tiles.length, tiles.length + free),
    ),
    oldest !== undefined &&
      html(
        row(words.oldest, words.years(yearsOf(town, oldest))),
        harvest.first !== undefined &&
          row(words.next, whenIn(harvest.first)) + row(words.gives, inHalves(harvest.units)),
      ),
    // A whole load is a row of jars in the yard.
    jars > 0 && row(words.closed, inHalves(Math.max(jars, LOAD / 10))),
    '</dl>',
    free > 0 &&
      `<button class="main" data-do="lay-fields" data-id="${b.id}" data-crop="${plant}">${words.plant[plant]}</button>`,
  );
}
/** The one good that this house makes. */
export const goodOf = (b: Bld) => PLANTS[plantOf(b)].good;

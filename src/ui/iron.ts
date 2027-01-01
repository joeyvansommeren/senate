// The part of the panel of the ironworks: the ore, what a year gives and burns, and what a tunnel asks.
import { LOAD } from '../data/goods';
import { IRON_WORDS as words } from '../data/text/iron';
import { tilesIn } from '../sim/ground';
import {
  doIronAct,
  type IronAct,
  ironAsks,
  ironYear,
  landingsBelowIron,
  oreAt,
  oreFor,
  oreLeft,
  oreOf,
  orePlaces,
  priceOfAct,
  rockTiles,
  workAt,
} from '../sim/ironworks';
import type { Bld } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game } from './game';

const row = (name: string, value: string) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
const round = (loads: number) => Math.round(loads * 2) / 2;

export function ironHtml(b: Bld): string {
  const { town } = game;
  const place = b.kind === 'ironworks' && !b.site ? oreOf(town, b) : undefined;
  if (!place) return '';
  const left = oreLeft(town, place) / LOAD;
  const { loads, wood } = ironYear(town, place);
  const asks = ironAsks(town, b);
  const [says] = asks.map((act) => words.acts[act].says).filter(Boolean);
  return html(
    `<dl>${row(words.left, left ? words.loads(left) : words.none)}${left ? row(words.burns, words.wood(round(wood))) : ''}</dl>`,
    left > 0 && `<p>${words.year(round(loads))}</p>`,
    place.kind === 'beach' && `<p class="dim">${words.comes}.</p>`,
    workAt(town, place)?.closed !== undefined && `<p>${words.closed}</p>`,
    says && `<p>${says}</p>`,
    asks.length > 0 && `<div class="buttons">${asks.map((act) => button(b, act)).join('')}</div>`,
  );
}
function button(b: Bld, act: IronAct) {
  const { town } = game;
  const coins = priceOfAct(act);
  const isPoor = coins > 0 && town.state.money - coins < town.creditLimit;
  return `<button data-do="iron-act" data-id="${b.id}" data-act="${act}"${isPoor ? ' disabled' : ''}>${words.acts[act].button}${coins ? ` (${coins})` : ''}</button>`;
}

/** At the mouse, before he places it, and all ore of this map glows. */
export function ironNotes(x: number, y: number): string[] {
  const { town, view } = game;
  const place = oreFor(town, { x, y });
  const all = orePlaces(town).flatMap((one) => tilesIn(town, one.x, one.y, one.size));
  const near = place ? tilesIn(town, place.x, place.y, place.size) : [];
  view.hints.rock = { near, far: all.filter((tile) => !near.includes(tile)) };
  if (!place) return [];
  const { loads, wood } = ironYear(town, place);
  const landings = place.kind === 'tunnel' ? landingsBelowIron(town, place) : [];
  if (landings.length) view.hints.loses = landings.map(({ id }) => id);
  return [
    words.offer(round(loads), round(wood)),
    ...(place.kind === 'tunnel' ? [words.red(landings.length)] : []),
  ];
}
/** The card of ore in the land. */
export function oreFacts(tile: number): [name: string, value: string][] {
  const { town } = game;
  const place = rockTiles(town).get(tile) ?? oreAt(town, tile);
  if (!place) return [];
  const left = oreLeft(town, place) / LOAD;
  return [[words.left, left ? words.loads(left) : words.none]];
}

onAction({
  'iron-act': ({ dataset }) => {
    doIronAct(game.town, Number(dataset.id), dataset.act as IronAct);
    commands.refresh();
  },
});

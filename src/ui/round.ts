// The panel about a round.
import { ROUND_SERVICES } from '../data/buildings';
import { roundColour } from '../data/look';
import { ROUND_MAX_STEPS } from '../data/rules';
import { BUILDING_NAMES, ROUND, TIPS } from '../data/text';
import { betterRound, homesOn, roundSteps } from '../sim/rounds';
import type { Town } from '../sim/town';
import type { Beat } from '../sim/types';
import { html, onAction } from './dom';
import { commands, game, redrawMarks } from './game';
import { svg } from './icons';
import { closeInfo, showInfo } from './info';
import { hasTool } from './tools';

export const roundText = (tiles: number[]) =>
  TIPS.round(homesOn(game.town, tiles).size, roundSteps(game.town, tiles), ROUND_MAX_STEPS);

/** To look for a better round takes several milliseconds, so the answer stays until the town changes. */
let known = { town: undefined as Town | undefined, revision: 0, beat: 0, better: null as number[] | null };
function betterNow(beat: Beat) {
  const { town } = game;
  const { revision } = town;
  if (known.town !== town || known.revision !== revision || known.beat !== beat.id)
    known = { town, revision, beat: beat.id, better: betterRound(town, beat) };
  return known.better;
}

export function roundHtml(beat: Beat) {
  const { town } = game;
  const index = town.state.beats.indexOf(beat);
  const colour = `#${roundColour(index).toString(16).padStart(6, '0')}`;
  const crew = town.state.blds.filter((b) => b.beats.includes(beat.id));
  // Only services that the player can have.
  const lacking = ROUND_SERVICES.filter((kind) => hasTool(kind) && !crew.some((b) => b.kind === kind));
  const services = lacking.length
    ? ROUND.nobodyFrom(lacking.map((kind) => BUILDING_NAMES[kind]))
    : ROUND.complete;
  const better = betterNow(beat);
  return html(
    `<h1><i class="number" style="background:${colour}">${index + 1}</i>${ROUND.title(index + 1)}</h1>`,
    `<p class="${beat.broken ? 'warn' : ''}">${beat.broken ? ROUND.cut : `${roundText(beat.tiles)}.`}</p>`,
    `<p>${services}</p>`,
    better &&
      `<button class="main" data-do="improve-round">${ROUND.improve(homesOn(town, better).size)}</button>`,
    `<div class="buttons"><button data-do="redraw-round">${svg('round')}${ROUND.redraw}</button>`,
    `<button data-do="drop-round">${ROUND.remove}</button></div>`,
  );
}

const chosen = () => game.town.state.beats.find((beat) => beat.id === game.view.chosen.beat);
onAction({
  'improve-round': () => {
    const beat = chosen();
    const better = beat && betterNow(beat);
    if (better) game.town.changeBeat(beat.id, better);
    showInfo();
  },
  'redraw-round': () => {
    const beat = chosen();
    if (!beat) return;
    commands.setTool('round');
    game.redraw = beat.id;
    game.view.chosen = { beat: beat.id };
    redrawMarks();
  },
  'drop-round': () => {
    const beat = chosen();
    if (beat) game.town.dropBeat(beat.id);
    closeInfo();
  },
});

import { DESIGNS, PIECES } from '../../data/beauty';
import { BUILDINGS } from '../../data/buildings';
import { retiredYard } from '../../data/handbook';
import { BOOK } from '../../data/handbook/reader';
import type { PageName } from '../../data/text';
import { piecesOf } from '../../sim/beautyLayout';
import { crossingsOf } from '../../sim/crossingLine';
import { isPorter } from '../../sim/porters';
import type { Bld, Walker } from '../../sim/types';
import type { Met } from '../../view/meet';
import { game, type Tool } from '../game';

export const helpButton = (id: string) =>
  retiredYard(id)
    ? ''
    : `<button type="button" class="book-help" data-do="handbook" data-topic="${id}" title="${BOOK.name} (?)" aria-label="${BOOK.name}">?</button>`;

export const ledgerTopics: Record<PageName, string> = {
  goals: 'growth',
  water: 'b-well',
  safety: 'b-watch',
  culture: 'b-shrine',
  works: 'b-temple',
  people: 'work',
  districts: 'districts',
  food: 'food',
  goods: 'trade',
  money: 'money',
  annals: 'families',
  defence: 'raids',
};
export const buildingTopic = (b: Bld) => (b.kind === 'plot' && b.live ? `home-${b.q}` : `b-${b.kind}`);
export function walkerTopic(w: Walker) {
  if (w.job === 'round') {
    const b = game.town.bld(w.bld);
    return b ? `p-${b.kind}` : 'rounds';
  }
  return `p-${isPorter(game.town, w) ? 'porter' : w.job}`;
}

export function cardTopic(met: Met) {
  const { town } = game;
  switch (met.is) {
    case 'person':
      return walkerTopic(town.state.walkers.find((w) => w.id === met.id)!);
    case 'building':
      return buildingTopic(town.bld(met.id)!);
    case 'piece':
      return `o-${piecesOf(town).find((p) => p.id === met.id)!.kind}`;
    case 'crossing':
      return `x-${crossingsOf(town).find((p) => p.id === met.id)!.kind}`;
    case 'wall':
      return 'walls';
    case 'ruin':
      return 'fire';
    case 'thing':
      // Who stands at the hole of the granary, and what hangs there: one page tells what it means.
      if (met.what.startsWith('snake')) return 'hole';
      if (met.what.startsWith('harbour')) return 'lamp';
      return met.what.startsWith('wolf') ? 'buckets' : `t-${met.what}`;
  }
}
const tools: Partial<Record<Tool, string>> = {
  street: 'streets',
  round: 'rounds',
  ditch: 'ditches',
  fieldTrough: 't-fieldTrough',
  field: 'fields',
  copy: 'districts',
  district: 'districts',
  remove: 'remove',
  townWall: 'walls',
  townFence: 'walls',
  townGate: 'walls',
  townTower: 'walls',
  hand: 'contents',
};
export function toolTopic(tool: Tool) {
  if (tool in BUILDINGS) return `b-${tool}`;
  if (tool in PIECES) return `o-${tool}`;
  if (tool in DESIGNS) return `design-${tool}`;
  return tools[tool] ?? 'contents';
}

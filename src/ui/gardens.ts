// Gardens, squares, avenues and single pieces: what the tool would place at the pointer, and the note beside it.
import {
  type BeautyTool,
  type BeautyWord,
  DESIGNS,
  type DesignForm,
  type DesignTool,
  type FormOf,
  PIECES,
  type PieceKind,
  type SinglePiece,
  WORDS,
} from '../data/beauty';
import { DESIGN_TIPS, exactLoads, GOOD_NAMES, TIPS } from '../data/text';
import { buildDesign, checkDesign, type Design } from '../sim/beautyBuildings';
import {
  type Proposal,
  previewBeauty,
  proposeAvenue,
  proposeGarden,
  proposeLine,
  proposeSquare,
  uptoWater,
} from '../sim/beautyPlans';
import { inside, tileAt, xyOf } from '../sim/ground';
import type { MapPoint } from '../view/camera';
import { elbow } from './aim';
import { rectangle } from './brushNote';
import { game } from './game';

export const isDesign = (tool: string): tool is DesignTool => tool in DESIGNS;
export const isPiece = (tool: string): tool is SinglePiece => tool in PIECES;
export const isBeautyTool = (tool: string): tool is BeautyTool => isDesign(tool) || isPiece(tool);
/** Beds and paving come in rows, so a drag places more of them and the tool stays in the hand. */
export const comesInRows = (tool: BeautyTool) => isPiece(tool) && PIECES[tool].joins !== 'none';
/** Lines go on, like a street. A square or a garden is one thing. */
export const staysInHand = (tool: BeautyTool) => tool === 'avenue' || tool === 'border' || comesInRows(tool);

// ---------- the form of a tool ----------
const forms: Record<DesignTool, DesignForm> = {
  square: 'open',
  garden: 'formal',
  avenue: 'plane',
  border: 'hedge',
};
export const formOf = <T extends DesignTool>(tool: T) => forms[tool] as FormOf<T>;
export function setForm(tool: DesignTool, form: string) {
  if ((DESIGNS[tool] as readonly string[]).includes(form)) forms[tool] = form as DesignForm;
}
export function nextForm(tool: DesignTool) {
  const all: readonly DesignForm[] = DESIGNS[tool];
  forms[tool] = all[(all.indexOf(forms[tool]) + 1) % all.length];
}
/** The tool that places one more of these. */
export const toolOfPiece = (kind: PieceKind): BeautyTool =>
  (DESIGNS.border as readonly PieceKind[]).includes(kind) ? 'border' : (kind as SinglePiece);

// ---------- the plan at the pointer ----------
/** Without a drag a square and a garden have this size: the smallest one with a middle. */
const HALF = 1;
function around(tile: number) {
  const { town } = game;
  const last = town.map.size - 1 - HALF;
  const [x, y] = xyOf(town, tile).map((n) => Math.max(HALF, Math.min(last, n)));
  return [tileAt(town, x - HALF, y - HALF), tileAt(town, x + HALF, y + HALF)] as const;
}
/** The end of a straight line: along the longer side. */
function straight(from: number, to: number) {
  const { town } = game;
  const [x0, y0] = xyOf(town, from);
  const [x1, y1] = xyOf(town, to);
  return Math.abs(x1 - x0) >= Math.abs(y1 - y0) ? tileAt(town, x1, y0) : tileAt(town, x0, y1);
}
/** A garden wall stands on the side of the tile that is nearest to the pointer where the line begins. */
export function sideOf({ tile, x, y }: MapPoint, isAlongX?: boolean) {
  const [left, top] = xyOf(game.town, tile);
  const [u, w] = [x - left - 0.5, y - top - 0.5];
  if (isAlongX ?? Math.abs(w) >= Math.abs(u)) return w < 0 ? 'north' : 'south';
  return u < 0 ? 'west' : 'east';
}

/** "from" is where the drag began, or the pointer itself. Null = the tool still waits for a drag. */
export function planAt(tool: BeautyTool, from: MapPoint, to: number): Proposal | null {
  const { town } = game;
  if (isPiece(tool)) return planPiece(tool, to);
  const isDrawn = from.tile !== to;
  if (tool === 'avenue')
    return isDrawn ? proposeAvenue(town, from.tile, straight(from.tile, to), formOf(tool)) : null;
  if (tool === 'border') {
    const end = straight(from.tile, to);
    const isAlongX = isDrawn ? Math.abs(end - from.tile) < town.map.size : undefined;
    return proposeLine(town, from.tile, end, formOf(tool), sideOf(from, isAlongX));
  }
  const corners = isDrawn ? ([from.tile, to] as const) : around(to);
  return tool === 'square'
    ? proposeSquare(town, ...corners, formOf(tool))
    : proposeGarden(town, ...corners, formOf(tool));
}

/** The plan skips occupied ground in a garden, even at the pointer itself. */
export function leftOut(tool: BeautyTool, from: number, to: number, plan: Proposal) {
  if (tool === 'garden' || tool === 'square') {
    const corners = from === to ? around(to) : ([from, to] as const);
    const used = new Set(plan.pieces.filter((p) => p.across === undefined).map((p) => p.tile));
    return rectangle(...corners).filter((tile) => !used.has(tile));
  }
  if (!plan.pieces.length && !plan.roads.length) return elbow(from, straight(from, to));
}

/** A large piece slides so that it covers the tile under the pointer and stands on free ground. */
function planPiece(kind: SinglePiece, tile: number): Proposal {
  const { town } = game;
  const [x, y] = xyOf(town, tile);
  const { size } = PIECES[kind];
  const middle = (size - 1) / 2;
  const places: { design: Design; far: number }[] = [];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++)
      if (inside(town, x - i, y - j))
        places.push({
          design: { pieces: [{ kind, tile: tileAt(town, x - i, y - j) }], roads: [] },
          far: Math.hypot(i - middle, j - middle),
        });
  places.sort((a, b) => a.far - b.far);
  const good = places.find(({ design }) => typeof checkDesign(town, design) !== 'string') ?? places[0];
  return previewBeauty(town, good.design);
}

/** An avenue that the player pulls over a river ends on its bank, and he should know why. */
export function endsAtWater(tool: BeautyTool, from: number, to: number) {
  const { town } = game;
  if (tool !== 'avenue' || from === to) return false;
  const tiles = elbow(from, straight(from, to));
  return uptoWater(town, tiles).length < tiles.length;
}

export const buildPlan = (plan: Proposal | null) => !!plan && !!buildDesign(game.town, plan);

/** Homes that get a better word. */
export const homesBetter = ({ changes }: Proposal) =>
  changes.filter(({ from, to }) => WORDS.indexOf(to) > WORDS.indexOf(from)).map(({ id }) => id);

/** How large it is, while the player draws. Without a drag it has the usual size, and no words. */
export function sizeSays(tool: BeautyTool, from: number, to: number): string {
  if (!isDesign(tool) || from === to) return '';
  const { town } = game;
  const isRow = tool === 'avenue' || tool === 'border';
  const [x0, y0] = xyOf(town, from);
  const [x1, y1] = xyOf(town, isRow ? straight(from, to) : to);
  const [width, length] = [Math.abs(x1 - x0) + 1, Math.abs(y1 - y0) + 1];
  if (!isRow) return DESIGN_TIPS.size(width, length);
  const tiles = elbow(from, straight(from, to));
  return DESIGN_TIPS.long((tool === 'avenue' ? uptoWater(town, tiles) : tiles).length);
}

/** One line each: "14 homes become Pleasant", "5 × 6 tiles, 240 coins, 0.35 loads of pottery", "3 gardeners". */
export function planSays(plan: Proposal, size = ''): { words: string; isBad: boolean } {
  const { cost, problem, hands, dry, untended, closer, report } = plan;
  if (problem && !report) return { words: [size, problem].filter(Boolean).join('\n'), isBad: true };
  const short = Math.ceil(cost.coins - (game.town.state.money - game.town.creditLimit));
  const price = [
    size,
    cost.coins > 0 && TIPS.coins(cost.coins),
    ...(['brick', 'pottery', 'wood'] as const).map(
      (good) => cost[good] > 0 && `${exactLoads(cost[good])} of ${GOOD_NAMES[good].toLowerCase()}`,
    ),
  ];
  const better = homesBetter(plan);
  // One line for the best news: the first word that most of them reach.
  const words = WORDS.filter((word) => plan.changes.some(({ id, to }) => to === word && better.includes(id)));
  const most = (word: BeautyWord) => plan.changes.filter(({ to }) => to === word).length;
  const [best] = words.sort((a, b) => most(b) - most(a));
  const notes = [
    best ? DESIGN_TIPS.becomes(most(best), best) : closer > 0 && DESIGN_TIPS.closer(closer),
    problem ? (short > 0 ? TIPS.short(short) : problem.replace(/\.$/, '')) : price.filter(Boolean).join(', '),
    hands > 0 && DESIGN_TIPS.gardeners(hands),
    dry > 0 && DESIGN_TIPS.dry(dry),
    untended > 0 && DESIGN_TIPS.untended(untended),
  ];
  return { words: notes.filter(Boolean).join('\n'), isBad: !!problem };
}

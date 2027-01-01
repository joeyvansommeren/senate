// The three tools of the wall: a line that the player drags, a gate on one tile and a tower on four. Before anybody pays, the note beside
// the pointer tells the price, and what stands in the way.
import { box as boxLog } from '../../blackbox/box';
import { WALL_PANEL, WALL_WORDS } from '../../data/text/war';
import { xyOf } from '../../sim/ground';
import type { Good, WallTool } from '../../sim/types';
import { buildWalls, planGate, planTower, planWall, type WallPlan, wallProblem } from '../../sim/war/walls';
import { onMap } from '../../view/squares';
import { elbow, firstWay } from '../aim';
import { game } from '../game';
import { play } from '../sound';

export const isWallTool = (tool: string): tool is WallTool =>
  tool === 'townFence' || tool === 'townWall' || tool === 'townGate' || tool === 'townTower';

function planAt(tile: number): WallPlan {
  const { town, tool, drag } = game;
  if (tool === 'townGate') return planGate(town, tile);
  if (tool === 'townTower') return planTower(town, ...xyOf(town, tile));
  const kind = tool === 'townFence' ? 'fence' : 'wall';
  if (drag?.kind !== 'wall') return planWall(town, [tile], kind);
  drag.alongX = firstWay(drag.from, tile, drag.alongX);
  return planWall(town, elbow(drag.from, tile, drag.alongX), kind);
}
/** What the note says while the tool is over this tile. */
export function lookWall(tile: number): { words: string; isBad: boolean } {
  const { town, view, tool, drag } = game;
  const plan = planAt(tile);
  view.hints.under = tile;
  const tiles = plan.parts.flatMap((part) => part.tiles);
  const why = plan.why || (plan.parts.length ? wallProblem(town, plan) : '');
  // Coins and a siege have no tile to blame.
  const bad = why && !plan.bad.length ? tiles : plan.bad;
  view.hints.footprint = { tiles, bad };
  if (!tiles.length && !bad.length)
    view.hints.refused = tool === 'townTower' ? onMap(town, ...xyOf(town, tile), 2) : [tile];
  if (plan.why) {
    // A street under a line that has not begun is a good place for a gate.
    const isStart =
      tool !== 'townGate' && tool !== 'townTower' && drag?.kind !== 'wall' && plan.why === WALL_WORDS.gate;
    return { words: isStart ? '' : plan.why, isBad: !isStart };
  }
  if (!plan.parts.length) return { words: '', isBad: false };
  if (why) return { words: why, isBad: true };
  const goods = Object.entries(plan.goods) as [Good, number][];
  return { words: WALL_PANEL.price(plan.coins, goods), isBad: false };
}
/** The end of the drag, or the click. Gives the reason if nothing was built. */
export function buildAt(tile: number): string {
  const { town, view } = game;
  const plan = planAt(tile);
  if (!plan.why && !plan.parts.length) return '';
  const why = boxLog.change(() => buildWalls(town, plan));
  if (why) return why;
  view.hints.footprint = undefined;
  play('place');
  return '';
}

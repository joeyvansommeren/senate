// Plan on a disposable town. Store concrete commands, never random choices: deleting a command
// during reduction must not change the tiles or the dice rolls of the remaining commands.
import { BUILDINGS } from '../src/data/buildings';
import { TERRAIN } from '../src/data/terrain';
import { aqueductLine, freeSprings } from '../src/sim/aqueduct';
import { placePiece } from '../src/sim/beautyBuildings';
import { stride } from '../src/sim/crossingLine';
import { buildCrossing } from '../src/sim/crossings';
import { digDitch, layPlanks, removeDitch } from '../src/sim/ditches';
import { walkToField, waysToFields } from '../src/sim/fieldLand';
import { clearFields, previewFields, sowFields } from '../src/sim/fields';
import { doorsOf, inside, neighbours, pathBetween, placeProblem, tilesOf, xyOf } from '../src/sim/ground';
import { isCovered, landAt, rockFieldsOf } from '../src/sim/pitLand';
import type { Town } from '../src/sim/town';
import { wayAlong } from '../src/sim/ways';
import { around, at, build, copyTown, type Opening, shuffled, yards } from './pit-openings';
import { banks } from './random-openings';

export type Move = { name: string; act: (t: Town) => unknown } | { name: string; ticks: number };
export function planMoves({ t: start, theme, roll, target, field }: Opening) {
  const t = copyTown(start);
  const moves: Move[] = [];
  const [first, second] = yards(t);
  const farm = t.state.blds.find((b) => b.kind === 'farmhouse');
  const pick = <T>(a: readonly T[]) => a[roll(a.length)];
  const act = (name: string, play: (t: Town) => unknown) => {
    if (!play(t)) return false;
    moves.push({ name, act: play });
    return true;
  };
  const wait = (ticks: number, until?: () => boolean) => {
    let n = 0;
    while (n < ticks && !until?.()) {
      t.step();
      n++;
    }
    if (n) moves.push({ name: `wait ${n}`, ticks: n });
  };
  const undo = () =>
    act('undo', (town) => {
      if (!town.canUndo) return false;
      // Undoing a work order returns false because no building moved. It still changed the town.
      town.undo();
      return true;
    });
  const remove = (tile: number, what: string) => act(`raze ${what} ${tile}`, (town) => town.remove(tile));
  const order = () => {
    const groups = shuffled(t.state.freePlay!.staffOrder, roll);
    act(`order ${groups.join(',')}`, (town) => {
      town.setStaffOrder(groups);
      return true;
    });
  };
  const pause = (id: number, on: boolean) =>
    act(`${on ? 'pause' : 'resume'} ${id}`, (town) => {
      const b = town.bld(id);
      if (!b || b.paused === on) return false;
      town.pause(id, on);
      return true;
    });
  const well = (tile: number, spare = new Set<number>(), what = '') =>
    act(`well ${tile}${what ? ` on ${what}` : ''}`, (town) => build(town, 'well', tile, spare));
  const sow = (tiles: number[], crop: 'beans' | 'wheat' | 'millet' = 'wheat') =>
    act(`sow ${crop} ${tiles}`, (town) => sowFields(town, crop, tiles));
  const wall = () => {
    for (const tile of shuffled(field.tiles, roll)) {
      const side = pick(neighbours(t, tile));
      if (act(`wall ${tile}-${side}`, (town) => placePiece(town, 'wall', tile, side))) return;
    }
  };
  function ferry(erase = false) {
    for (const [from, to] of shuffled(banks(t.map), roll)) {
      if (!act(`ferry ${from}-${to}`, (town) => buildCrossing(town, from, to, 'ferry'))) continue;
      if (erase) {
        const step = stride(t.map, from, to);
        if (remove(from + step * Math.floor((to - from) / step / 2), 'ferry')) undo();
      }
      return;
    }
  }

  function cropOnPath() {
    if (!farm) return;
    const ways = walkToField(t, farm.id);
    if (!ways) return;
    const options = previewFields(t, 'wheat', [...waysToFields(t, farm).keys()]).tiles.filter(
      (one) => !one.lack,
    );
    const rock = new Set(rockFieldsOf(t.map).flatMap((one) => one.tiles));
    const crops = options.flatMap(({ tile }) => {
      const before = ways.get(tile)?.before;
      return before !== undefined && before !== tile && rock.has(before) && landAt(t, before) === 'free'
        ? [{ tile, before }]
        : [];
    });
    const crop = crops.find((c) => c.before === target) ?? crops[0];
    if (!crop) return;
    const sides = neighbours(t, crop.tile);
    const spare = new Set([...sides, crop.tile]);
    for (const tile of sides) if (tile !== crop.before && !isCovered(t, tile)) well(tile, spare);
    if (!sow([crop.tile])) return;
    // Leave the walk as the only unpaved rock. A street still lets the farmer pass.
    const pave = [...rock].filter((tile) => tile !== crop.before && tile !== crop.tile);
    act(`pave other rock except ${crop.before},${crop.tile}`, (town) => town.pave(pave));
  }

  function sealCart() {
    wait(340, () => !!first.dig?.cart);
    if (!first.dig?.cart) return;
    if (!roll(3)) {
      // Try building over a block left on the ground, without using Undo.
      if (!remove(at(t, first), 'yard')) return;
      const block = t.state.freePlay!.pit!.blocks?.[0];
      if (block !== undefined && !arches(block)) well(block);
      return;
    }
    const holes = Object.keys(t.state.freePlay!.pit!.floors).map(Number);
    const rim = new Set(holes.flatMap((tile) => neighbours(t, tile)).filter((tile) => !isCovered(t, tile)));
    for (const tile of rim) well(tile, rim);
    if (remove(at(t, first), 'yard')) undo();
  }

  function arches(over = target) {
    const options = shuffled(around(t, over, 16), roll);
    const width = BUILDINGS.aqueduct.size;
    for (const { tile: spring } of freeSprings(t)) {
      for (const tile of options) {
        const [x, y] = xyOf(t, tile);
        if (!inside(t, x + width - 1, y + width - 1)) continue;
        const line = aqueductLine(t, x, y, spring);
        if (!line?.includes(over)) continue;
        if (
          !act(`aqueduct ${tile} from ${spring}`, (town) =>
            build(town, 'aqueduct', tile, new Set(line), spring),
          )
        )
          continue;
        if (over === target && remove(tile, 'tower')) {
          wait(12);
          undo();
        }
        return true;
      }
    }
  }

  // A pump can lift water from either bank. Choose a straight ditch with room to cross it.
  function water() {
    const size = t.map.size;
    const waters = [...t.map.terrain.keys()].filter((i) => t.map.terrain[i] === TERRAIN.water);
    const [x0, y0] = xyOf(t, target);
    const distance = (tile: number) => {
      const [x, y] = xyOf(t, tile);
      return Math.abs(x - x0) + Math.abs(y - y0);
    };
    const close = shuffled(waters, roll).sort((a, b) => distance(a) - distance(b));
    const sites = new Set(close.flatMap((tile) => around(t, tile, 2)));
    for (const tile of sites) {
      const [x, y] = xyOf(t, tile);
      const why = placeProblem(t, 'pump', x, y);
      if (why && why !== 'street') continue;
      const test = copyTown(t);
      const pump = build(test, 'pump', tile);
      if (!pump) continue;
      for (const start of tilesOf(test, pump))
        for (const by of shuffled([1, -1, size, -size], roll)) {
          const line = Array.from({ length: 6 + roll(4) }, (_, i) => start + i * by);
          const mid = line[line.length >> 1];
          const across = Math.abs(by) === 1 ? size : 1;
          const deck = [mid - across, mid, mid + across];
          const attempt = copyTown(test);
          if (!digDitch(attempt, line, true) || !layPlanks(attempt, deck)) continue;
          act(`pump ${tile}`, (town) => build(town, 'pump', tile));
          act(`ditch ${line}`, (town) => digDitch(town, line, true));
          act(`planks ${deck}`, (town) => layPlanks(town, deck));
          if (remove(mid, 'planks')) undo();
          if (act(`fill ditch ${mid}`, (town) => removeDitch(town, mid))) undo();
          return;
        }
    }
  }

  function cutWay(way: number[], what: string) {
    if (way.length < 3) return;
    const mid = way[Math.floor(way.length / 2)];
    if (t.state.roads[mid]) {
      if (remove(mid, what)) undo();
    } else if (well(mid, new Set(), what)) {
      if (remove(mid, what)) undo();
      undo();
    }
  }
  function paths() {
    if (farm) {
      const ways = walkToField(t, farm.id);
      if (ways) {
        const far = [...waysToFields(t, farm).keys()].reverse().find((i) => ways.has(i) && sow([i]));
        if (far !== undefined) cutWay(wayAlong(ways, far), 'farm path');
      }
    }
    wait(30);
    const ox = t.state.walkers.find((w) => w.job === 'ox');
    if (ox) cutWay(ox.path, 'ox way');
    const road = pathBetween(t, [t.map.gate], doorsOf(t, first), true);
    if (road) cutWay(road, 'gate road');
    const cart = t.carts.get(first.id);
    if (cart) cutWay(cart, 'cart way');
    if (remove(at(t, first), 'yard')) undo();
  }

  switch (theme) {
    case 'farm':
      wait(5);
      cropOnPath();
      wait(10 + roll(16));
      break;
    case 'cart':
      sealCart();
      break;
    case 'share': {
      const sides = neighbours(t, target);
      sow(sides);
      if (second) pause(first.id, true);
      wait(10 + roll(10));
      if (second) pause(first.id, false);
      const side = pick(sides);
      act(`clear crop ${side}`, (town) => clearFields(town, [side]));
      break;
    }
    case 'arches':
      arches();
      break;
    case 'winter':
      ferry();
      order();
      sow(around(t, target, 2), 'beans');
      wait(3);
      break;
    case 'water':
      water();
      ferry(true);
      break;
    case 'paths':
      paths();
      break;
    case 'mix':
      wall();
      for (let i = 0; i < 8; i++) {
        const tile = pick(field.tiles);
        const b = pick(yards(t));
        switch (roll(10)) {
          case 0:
            wall();
            break;
          case 1:
            well(tile);
            break;
          case 2:
            order();
            break;
          case 3:
            sow([tile], roll(2) ? 'millet' : 'beans');
            break;
          case 4:
            if (b) pause(b.id, !b.paused);
            break;
          case 5:
            if (b) remove(at(t, b), 'yard');
            break;
          case 6:
            undo();
            break;
          case 7:
            if (landAt(t, tile) === 'free') act(`pave ${tile}`, (town) => town.pave([tile]));
            break;
          default:
            wait(1 + roll(60));
        }
      }
      break;
  }
  if (!moves.length) {
    wall();
    wait(15);
  }
  return moves;
}

// What the ear is near to: counts people, river and kilns on the screen.
import { today } from '../sim/calendar';
import type { MapDef } from '../sim/types';
import { whoStops } from '../sim/visits';
import { middleOf } from '../view/camera';
import { isWet } from '../view/moods';
import { game } from './game';
import type { Scene } from './sound';

/** The tiles of the river of each map. */
const rivers = new WeakMap<MapDef, number[]>();
function riverOf(map: MapDef) {
  let tiles = rivers.get(map);
  if (!tiles) {
    tiles = [];
    map.terrain.forEach((kind, tile) => {
      if (isWet(kind)) tiles!.push(tile);
    });
    rivers.set(map, tiles);
  }
  return tiles;
}

export function sceneNow(): Scene {
  const { town, view } = game;
  const { world, app } = view;
  const { width, height } = app.screen;
  /** Where on the screen, from 0 to 1, or undefined if it is outside. */
  const across = (tile: number) => {
    const [px, py] = middleOf(view, town, tile);
    const x = world.x + px * world.scale.x;
    const y = world.y + py * world.scale.y;
    return x >= 0 && y >= 0 && x <= width && y <= height ? x / width : undefined;
  };
  const river = riverOf(town.map)
    .map(across)
    .filter((x) => x !== undefined);
  const middle = river.length ? river.reduce((sum, x) => sum + x, 0) / river.length : 0.5;
  const burns = town.state.blds.filter((b) => b.fire && !b.paused);
  // Who stands and looks does not talk.
  const isStill = whoStops(town);
  return {
    people: town.state.walkers.filter((w) => !isStill?.(w) && across(w.path[w.i]) !== undefined).length,
    river: river.length,
    x: middle * 2 - 1,
    kilns: burns.filter((b) => across(b.y * town.map.size + b.x) !== undefined).length,
    season: today(town).season,
  };
}

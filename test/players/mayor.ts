// The Steward lays out one street. After three years the mayor builds the next streets in pairs.
// Every line, plot, order and stage goes through the same commands as a human player.

import { BUILDINGS } from '../../src/data/buildings';
import { VALLEY } from '../../src/data/maps';
import { clearFields, hasFields } from '../../src/sim/fields';
import {
  doorsOf,
  gapTo,
  isJoined,
  placeProblem,
  stepsAround,
  tileAt,
  tilesIn,
  xyOf,
} from '../../src/sim/ground';
import { spotFor } from '../../src/sim/spots';
import type { Town } from '../../src/sim/town';
import type { Kind } from '../../src/sim/types';
import { stagesOf } from '../../src/sim/works';
import { elbow } from '../towns';
import { layWholeFarm } from './farmer';
import { streetTo } from './spots';
import { openBank } from './stone';
import { answerTheatreWish, buildNextStage } from './theatre';

export class Mayor {
  private plan: { goal: string; tryNow: () => boolean }[] = [];
  next = '';
  /** All tiles of his plan. Who builds before him keeps them free of farms. */
  readonly ground = new Set<number>();
  constructor(
    public t: Town,
    /** He opens a quarry first. With "piers" his aqueduct stands on stone, and he leaves its last stage out. */
    private stone?: 'quarry' | 'piers',
  ) {
    this.order('stop changing rounds', () => t.setAuto(false));
    this.stage('conduit');
    if (stone) this.quarry();
    if (t.map === VALLEY) this.valley();
    else this.mouth();
  }
  act() {
    // A longer strip can cross a rock or another building. Skip occupied sites without spending an action.
    while (this.plan.length) {
      const wish = this.plan[0]!;
      this.next = wish.goal;
      const rev = this.t.revision;
      if (!wish.tryNow()) return;
      this.plan.shift();
      if (this.t.revision !== rev) return;
    }
    if (this.t.rules.theatre && (answerTheatreWish(this.t) || buildNextStage(this.t))) {
      this.next = 'theatre';
      return;
    }
    this.next = 'done';
  }
  /** Another player has built on this place: he goes on with the next thing of his list. */
  skip() {
    return this.plan.shift()?.goal ?? '';
  }
  private order(goal: string, act: () => void) {
    this.plan.push({
      goal,
      tryNow: () => {
        act();
        return true;
      },
    });
  }
  private street(x: number, y: number, a: number, b: number) {
    this.mark(elbow(this.t, x, y, a, b));
    this.order('street', () => {
      const tiles = elbow(this.t, x, y, a, b);
      this.makeRoom(tiles);
      this.t.pave(tiles);
    });
  }
  private mark(tiles: number[]) {
    for (const tile of tiles) this.ground.add(tile);
  }
  /** His plan is older than the farms of the Steward. A field gives way, and a farmhouse goes to another place. */
  private makeRoom(tiles: number[]) {
    const { t } = this;
    const houses = new Set(tiles.map((tile) => t.bld(t.buildingAt[tile])));
    for (const b of houses) {
      if (b?.kind !== 'farmhouse') continue;
      t.remove(tileAt(t, b.x, b.y));
      this.farms(1);
      // It feeds the town now, so the new one comes before the rest of his list.
      this.plan.splice(1, 0, this.plan.pop()!);
    }
    clearFields(t, tiles);
  }
  private quarry() {
    this.plan.push({
      goal: 'quarry',
      tryNow: () => {
        if (this.t.state.money < BUILDINGS.quarry.cost + 200) return false;
        openBank(this.t, 'quiet');
        return true;
      },
    });
  }
  private build(kind: Kind, planX: number, planY: number, spring?: number) {
    const t = this.t;
    const { size } = BUILDINGS[kind];
    let [x, y] = [planX, planY];
    this.mark(tilesIn(t, x, y, size));
    this.plan.push({
      goal: [kind, x, y].join(' '),
      tryNow: () => {
        if (t.state.money < BUILDINGS[kind].cost + 120) return false;
        this.makeRoom(tilesIn(t, x, y, size));
        const trouble = placeProblem(t, kind, x, y, spring);
        if (trouble === 'arches') {
          // An aqueduct goes round what stands in its way, so it can lie on this place now. The nearest one beside it will do.
          const around = Array.from({ length: 81 }, (_, i) => [(i % 9) - 4, Math.floor(i / 9) - 4])
            .sort(([a, b], [c, d]) => a * a + b * b - c * c - d * d)
            .find(([a, b]) => [undefined, 'street'].includes(placeProblem(t, kind, planX + a, planY + b)));
          if (!around) throw new Error(`${this.next} ${trouble}`);
          [x, y] = [planX + around[0], planY + around[1]];
          return false;
        }
        if (trouble === 'street') {
          const road = streetTo(t, tilesIn(t, x, y, size));
          if (!t.pave(road)) throw new Error(`No street to ${this.next}`);
          return false;
        }
        if (trouble === 'water' || trouble === 'tower' || trouble === 'dry') return false;
        const b = trouble ? null : t.place(kind, x, y, spring);
        if (!b) throw new Error(`${this.next} ${trouble}`);
        // On another place than planned the street beside it may lead nowhere.
        if ((x !== planX || y !== planY) && !isJoined(t, [t.map.gate], doorsOf(t, b))) {
          t.pave(gapTo(t, new Set(tilesIn(t, x, y, size))) ?? []);
        }
        return true;
      },
    });
  }
  private stage(kind: Kind, n = 0) {
    // Few hands make goods here, so beds would stay empty. Farmers in winter feed the south.
    const answer = kind === 'aqueduct' ? 'streets' : 'weights';
    this.plan.push({
      goal: `${kind} stage`,
      tryNow: () => {
        const b = this.t.state.blds.filter((b) => b.kind === kind)[n]!;
        if (b.work!.running || b.site) return false;
        const stage = stagesOf(this.t, b)[b.work!.done];
        // Somebody else has finished it.
        if (!stage) return true;
        const isLast = b.work!.done === stagesOf(this.t, b).length - 1;
        // Stone brings after four stages what timber brings after five.
        if (this.stone === 'piers' && kind === 'aqueduct' && isLast) return true;
        if (this.t.state.money < stage.coins + 120) return false;
        const piers = this.stone === 'piers' && stage.id === 'waterBridge' ? 'stone' : undefined;
        return this.t.startStage(b.id, undefined, stage.asks ? answer : piers) === '';
      },
    });
  }
  // On each street the seller walks to the end and back. Leave the cross streets free for carts.
  private row(x: number, y: number, end: number, shops = false, vertical = false) {
    const t = this.t;
    const start = vertical ? y : x;
    const at = (i: number, d: number): [number, number] => (vertical ? [x + d, i] : [i, y + d]);
    const tiles = elbow(t, x, y, ...at(end, 0));
    this.street(x, y, ...at(end, 0));
    this.order('round', () => {
      const beat = t.addBeat([...tiles, ...tiles.slice(1, -1).reverse()]);
      if (!beat || beat.broken) throw Error(`Bad round ${[x, y, end]}`);
    });
    const surround = (kind: Kind, a: number) => {
      this.plan.push({
        goal: `${kind} ${a} ${y}`,
        tryNow: () => {
          if (t.state.money < BUILDINGS[kind].cost + 50) return false;
          for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5])
            for (const side of [-1, 1]) {
              if (a + d < start || a + d > end) continue;
              this.makeRoom(tilesIn(t, ...at(a + d, side), BUILDINGS[kind].size));
              if (t.place(kind, ...at(a + d, side))) return true;
            }
          return false;
        },
      });
    };
    for (const a of end - start > 12 ? [start + 5, end - 5] : [Math.floor((start + end) / 2)]) {
      surround('fountain', a);
      surround('shrine', a);
    }
    if (shops) {
      surround('food', end - 5);
      surround('goods', end - 5);
    }
    for (const top of [-2, 1])
      for (let i = start - 1; i <= end; i++) {
        this.mark(tilesIn(t, ...at(i, top), BUILDINGS.plot.size));
        this.plan.push({
          goal: 'plots',
          tryNow: () => {
            if (t.state.money < 60) return false;
            this.makeRoom(tilesIn(t, ...at(i, top), BUILDINGS.plot.size));
            t.place('plot', ...at(i, top));
            return true;
          },
        });
      }
  }
  private hall(x: number, y: number, n: number) {
    this.build('marketHall', x, y);
    this.stage('marketHall', n);
    this.stage('marketHall', n);
  }
  private finish(n: number) {
    this.stage('marketHall', n);
    this.stage('marketHall', n);
  }
  private bring(kind: Kind, good: 'grain' | 'pottery' | 'wood' | 'bread', loads: number) {
    this.order('supply the new street', () =>
      this.t.setOrder(this.t.state.blds.filter((b) => b.kind === kind).at(-1)!.id, good, {
        kind: 'fetches',
        loads,
      }),
    );
  }
  /** On the place near here that the guide would point at. */
  private nearby(wanted: Kind, x: number, y: number) {
    const kind = wanted === 'farm' && hasFields(this.t) ? 'farmhouse' : wanted;
    this.plan.push({
      goal: `${kind} near ${x} ${y}`,
      tryNow: () => {
        const { t } = this;
        if (t.state.money < BUILDINGS[kind].cost + 150) return false;
        const spot = spotFor(t, kind, tileAt(t, x, y));
        if (!spot) return true;
        const [a, b] = xyOf(t, spot.tile);
        if (kind === 'farmhouse' ? layWholeFarm(t, a, b) : t.place(kind, a, b)) return true;
        t.pave(streetTo(t, tilesIn(t, a, b, BUILDINGS[kind].size)));
        return false;
      },
    });
  }
  /** Work for idle hands. */
  private farms(count: number) {
    const [x, y] = xyOf(this.t, this.t.map.places.fields!);
    for (let i = 0; i < count; i++) this.nearby('farm', x, y);
  }
  /** Farmers come to the halls only after their harvest, so he buys then for the months without them. */
  private fillGranaries(loads: number) {
    this.order('buy grain in autumn', () => this.t.setTrade('pisae', 'grain', { kind: 'buy', loads }));
  }
  private valley() {
    this.street(31, 24, 49, 24);
    this.hall(36, 19, 0);
    this.row(32, 24, 48);
    this.build('bakery', 32, 28);
    this.finish(0);
    this.street(24, 29, 24, 33);
    this.row(6, 33, 24);
    this.build('food', 25, 33);
    this.build('goods', 25, 34);
    this.order('buy grain', () => this.t.setTrade('pisae', 'grain', { kind: 'buy', loads: 16 }));
    this.build('claypit', 12, 50);
    this.build('kiln', 6, 25);
    this.build('bakery', 22, 30);
    // The north still drinks from the old tower.
    this.street(33, 12, 33, 16);
    this.street(23, 16, 42, 16);
    this.street(42, 16, 42, 9);
    this.street(30, 9, 52, 9);
    this.street(30, 9, 30, 12);
    this.build('granary', 30, 13);
    this.build('store', 27, 9);
    this.bring('granary', 'grain', 3);
    this.bring('granary', 'bread', 4);
    this.bring('store', 'pottery', 3);
    this.build('bakery', 25, 13);
    this.row(23, 16, 42, true);
    this.build('kiln', 10, 20);
    // The old channel is almost used up.
    this.build('aqueduct', 31, 40);
    this.stage('aqueduct');
    this.row(30, 9, 52, true);
    this.stage('aqueduct');
    // While the builders work he moves timber and pots across the ford for the southern halls.
    this.street(21, 43, 30, 43);
    this.street(21, 43, 21, 51);
    this.street(34, 45, 34, 51);
    this.build('store', 26, 40);
    this.bring('store', 'wood', 5);
    this.bring('store', 'pottery', 5);
    this.build('granary', 36, 46);
    this.stage('aqueduct');
    this.build('kiln', 10, 18);
    this.hall(16, 46, 1);
    this.stage('aqueduct');
    this.build('bakery', 32, 46);
    this.row(21, 43, 42);
    this.finish(1);
    this.fillGranaries(40);
    this.farms(2);
    this.row(18, 51, 34);
    this.stage('aqueduct');
    this.hall(48, 48, 2);
    this.street(46, 45, 46, 56);
    this.row(38, 53, 60);
    this.farms(2);
    this.build('largeBaths', 15, 16);
    this.finish(2);
    this.build('forester', 20, 15);
    this.build('kiln', 10, 15);
    this.row(40, 56, 60);
    this.fill();
  }
  private fill() {
    const t = this.t;
    const streets = () => t.state.beats.flatMap((b) => b.tiles);
    this.plan.push({
      goal: 'infill',
      tryNow: () => {
        if (t.state.money < 80) return false;
        const served = (kind: Kind) =>
          stepsAround(
            t,
            t.state.blds.filter((b) => b.kind === kind).flatMap((b) => doorsOf(t, b)),
            6,
          );
        const fountains = served('fountain');
        const shrines = served('shrine');
        for (const tile of new Set(streets())) {
          if (!fountains.has(tile) || !shrines.has(tile)) continue;
          const x = tile % t.map.size,
            y = Math.floor(tile / t.map.size);
          for (const [a, b] of [
            [-1, -2],
            [0, -2],
            [1, 0],
            [1, -1],
            [-1, 1],
            [0, 1],
            [-2, 0],
            [-2, -1],
          ])
            if (t.place('plot', x + a, y + b)) return false;
        }
        return true;
      },
    });
  }
  private mouth() {
    this.street(57, 38, 57, 43);
    this.street(57, 33, 57, 24);
    this.hall(47, 28, 0);
    this.street(50, 27, 50, 24);
    this.row(44, 24, 63);
    this.build('bakery', 59, 31);
    this.finish(0);
    this.row(39, 43, 59);
    this.order('buy grain', () => this.t.setTrade('pisae', 'grain', { kind: 'buy', loads: 16 }));
    this.build('claypit', 33, 46);
    this.build('kiln', 58, 29);
    this.build('bakery', 61, 31);
    // The south bank still drinks from the old tower.
    this.street(23, 52, 42, 52);
    this.build('granary', 33, 48);
    this.build('store', 29, 53);
    this.row(23, 52, 42, true);
    this.build('kiln', 60, 29);
    // The old channel is almost used up. The hall takes its place before the line is surveyed.
    this.build('marketHall', 54, 15);
    this.street(48, 20, 63, 20);
    this.street(40, 2, 40, 13);
    // A street that runs along the way of the line would send it round: 22 tiles more.
    this.order('clear the way of the water', () => {
      for (const y of [19, 21, 22, 23])
        if (this.t.state.roads[tileAt(this.t, 63, y)]) this.t.remove(tileAt(this.t, 63, y));
    });
    this.build('aqueduct', 49, 12, this.t.map.springs![1].tile);
    // A farmhouse in the way would make the line longer.
    this.farms(1);
    this.stage('aqueduct');
    this.row(52, 42, 61, true, true);
    this.stage('aqueduct');
    this.build('granary', 50, 4);
    this.stage('marketHall', 1);
    this.stage('aqueduct');
    this.stage('marketHall', 1);
    this.stage('aqueduct');
    this.fillGranaries(40);
    this.row(47, 20, 59);
    this.finish(1);
    this.farms(2);
    this.nearby('bakery', 51, 17);
    this.stage('aqueduct');
    this.row(31, 9, 52);
    this.nearby('kiln', 59, 35);
    this.farms(2);
    this.hall(35, 12, 2);
    this.row(29, 6, 40);
    this.finish(2);
    this.nearby('kiln', 43, 48);
    this.nearby('bakery', 31, 49);
    this.street(52, 61, 24, 61);
    this.street(30, 62, 47, 62);
    this.row(34, 61, 44, true);
    this.street(27, 52, 27, 61);
    this.row(21, 49, 61, true, true);
    this.street(21, 52, 25, 52);
    this.street(38, 26, 27, 26);
    this.row(27, 26, 39, true);
    this.row(28, 2, 40);
    this.build('largeBaths', 32, 33);
    this.bring('granary', 'bread', 4);
    this.bring('granary', 'grain', 4);
    this.build('watch', 46, 39);
    this.fill();
  }
}

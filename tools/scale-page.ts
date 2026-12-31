// The game with large towns in it, for tools/scale.ts. It measures in the page itself, with the real picture.
import { MAPS } from '../src/data/maps';
import { MONTH, TICK_MS } from '../src/data/year';
import { forecast, forecasting } from '../src/sim/farms';
import { countPeople } from '../src/sim/homes';
import { loadTown, saveTown } from '../src/sim/save';
import type { Town } from '../src/sim/town';
import '../src/ui/main';
import { bigTown } from '../test/big-town';

interface Game {
  town: Town;
  open(map: string): void;
  frame(now: number): void;
  setSpeed(speed: number): void;
  view: {
    centre(town: Town, x: number, y: number): void;
    rotate(town: Town, quarter: number): void;
    world: { x: number; y: number; position: { set(x: number, y: number): void } };
    ground: { blocks: { isAwake: boolean; isDrawn: boolean }[] };
    app: { ticker: { stop(): void }; render(): void };
  };
}
declare const window: Window & { game: Game; scale: unknown };

const round = (n: number) => Math.round(n * 100) / 100;
/** The middle one, and the one that only one in a hundred is worse than. */
const summary = (times: number[]) => {
  const sorted = [...times].sort((a, b) => a - b);
  const at = (part: number) => round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))]!);
  const mean = round(times.reduce((sum, n) => sum + n, 0) / times.length);
  return { median: at(0.5), worst1: at(0.99), max: at(1), mean };
};
const time = <T>(work: () => T): [ms: number, result: T] => {
  const start = performance.now();
  const result = work();
  return [round(performance.now() - start), result];
};
const nextPicture = () => new Promise(requestAnimationFrame);

function count() {
  const { town } = window.game;
  const { blds, roads, walkers } = town.state;
  const streets = roads.filter(Boolean).length;
  return { people: countPeople(town), buildings: blds.length, streets, walkers: walkers.length };
}

window.scale = {
  /** Null if so many people do not fit. */
  open(size: number, people: number) {
    const town = bigTown(size, people);
    if (!town) return null;
    MAPS.push(town.map);
    const [save, text] = time(() => saveTown(town));
    const [load, reading] = time(() => loadTown(text));
    if (!reading.town) return { problem: reading.problem };
    localStorage.clear();
    let isStored = true;
    try {
      localStorage.setItem(`senate-save-free-${town.map.key}`, text);
    } catch {
      isStored = false;
    }
    const [open] = time(() => window.game.open(town.map.key));
    const [first] = time(() => window.game.frame(performance.now()));
    window.game.view.app.ticker.stop();
    // The middle of the homes, where the most happens.
    const { tiles } = window.game.town.state.beats[0]!;
    window.game.view.centre(window.game.town, tiles[8]! % size, Math.floor(tiles[8]! / size) + 3);
    return { save, saveMB: round(text.length / 1e6), load, isStored, open, first, ...count() };
  },
  count,
  /** Ticks alone, without a picture. */
  ticks(count: number) {
    const { town } = window.game;
    const times: number[] = [];
    for (let i = 0; i < count; i++) times.push(time(() => town.step())[0]);
    town.news = [];
    return { ...summary(times), ofMonth: town.state.tick % MONTH };
  },
  /** Pictures at 60 a second with their ticks. The clock is ours, so that a slow frame does not skip any work. */
  async frames(speed: number, count: number) {
    const { game } = window;
    game.setSpeed(speed);
    const [work, render, ticks]: number[][] = [[], [], []];
    let now = performance.now();
    game.frame(now);
    const first = game.town.state.tick;
    for (let i = 0; i < count; i++) {
      // The card of a new rank stops the clock.
      document.querySelector<HTMLElement>('#screen-end[open] [data-do="stay"]')?.click();
      // Important news stops speed 10, and here it must go on.
      if (!document.querySelector(`#bar [data-speed="${speed}"][aria-pressed=true]`)) game.setSpeed(speed);
      now += 1000 / 60;
      work!.push(time(() => game.frame(now))[0]);
      ticks!.push(game.town.state.tick % MONTH);
      render!.push(time(() => game.view.app.render())[0]);
      // Else the graphics card falls behind, and we would measure the wait for it.
      await nextPicture();
    }
    const all = work!.map((ms, i) => ms + render![i]!);
    // At a high speed the game leaves out ticks before it leaves out pictures.
    const reached = round(((game.town.state.tick - first) * TICK_MS) / ((count * 1000) / 60));
    /** The tick of the month after which the slowest picture came. */
    const slowestAt = ticks![all.indexOf(Math.max(...all))];
    return {
      all: summary(all),
      work: summary(work!),
      late: all.filter((ms) => ms > 1000 / 60).length,
      slowestAt,
      reached,
    };
  },
  /** The first days of May, when the land for the picture of the annals gets ready, and then June, when it is taken. */
  async june(speed: number) {
    const { game } = window;
    const { town, view } = game;
    game.setSpeed(speed);
    const count = () =>
      new Promise<number>((resolve) => {
        const request = indexedDB.open('senate-annals', 1);
        request.onsuccess = () => {
          const { result } = request;
          const keys = result.transaction('pictures').objectStore('pictures').count();
          keys.onsuccess = () => {
            result.close();
            resolve(keys.result);
          };
        };
      });
    const had = await count();
    const parts: Record<'april' | 'may' | 'june', number[]> = { april: [], may: [], june: [] };
    let now = performance.now();
    const live = async (part: keyof typeof parts, pictures: number) => {
      for (let i = 0; i < pictures; i++) {
        if (!document.querySelector(`#bar [data-speed="${speed}"][aria-pressed=true]`)) game.setSpeed(speed);
        now += 1000 / 60;
        const [ms] = time(() => {
          game.frame(now);
          view.app.render();
        });
        parts[part].push(ms);
        await nextPicture();
      }
    };
    // Free play begins in March, so April is the second month.
    const year = Math.ceil(town.state.tick / MONTH / 12) * 12;
    const goTo = (month: number) => {
      town.state.tick = (year + month - 3) * MONTH + 60;
      town.state.freePlay!.trade.year = -27 + year / 12;
    };
    goTo(4);
    await live('april', 150);
    goTo(5);
    await live('may', 400);
    goTo(6);
    await live('june', 250);
    const all = Object.values(parts).flat();
    return {
      april: summary(parts.april),
      may: summary(parts.may),
      june: summary(parts.june),
      late: all.filter((ms) => ms > 16).length,
      pictures: (await count()) - had,
    };
  },
  memory() {
    const { town } = window.game;
    const heap = (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize;
    let ways = 0;
    for (const { bytes } of town.distances.values()) ways += bytes;
    return {
      heapMB: Math.round(heap / 1e6),
      distances: town.distances.size,
      distancesMB: Math.round(ways / 1e6),
    };
  },
  /** Time until the town goes on after one change of the layout. */
  changes() {
    const { town } = window.game;
    const { size } = town.map;
    const home = town.state.blds.find((b) => b.kind === 'plot')!;
    const tile = town.map.gate + size * 2 + 1;
    const place = town.state.beats[0]!.tiles[0]! + size * 3 + 7;
    const [remove] = time(() => town.remove(home.y * size + home.x));
    const [house] = time(() => town.place('plot', home.x, home.y));
    const [street, isPaved] = time(() => town.pave([tile]));
    const [next] = time(() => town.step());
    const [saved] = time(() => town.place('well', place % size, Math.floor(place / size)));
    return { house, remove, street, isPaved, next, well: saved };
  },
  /** The camera goes from the gate over the whole map, 25 pixels in each picture. Every block in sight must be drawn. */
  async pan() {
    const { view, frame } = window.game;
    const { town } = window.game;
    const times: number[] = [];
    let holes = 0;
    window.game.setSpeed(4);
    view.centre(town, 8, town.map.size / 2);
    const [x, y] = [view.world.x, view.world.y];
    for (let i = 0; i < 400; i++) {
      view.world.position.set(x - i * 25, y - i * 12);
      const [ms] = time(() => {
        frame(performance.now());
        view.app.render();
      });
      if (i) times.push(ms);
      holes += view.ground.blocks.filter((block) => block.isAwake && !block.isDrawn).length;
      await nextPicture();
    }
    const ready = view.ground.blocks.filter((block) => block.isDrawn).length;
    return { ...summary(times), holes, ready, blocks: view.ground.blocks.length };
  },
  /** The time until the first picture after a quarter turn. */
  turn() {
    const { game } = window;
    const [turn] = time(() => {
      game.view.rotate(game.town, 1);
      game.frame(performance.now());
      game.view.app.render();
    });
    return { turn };
  },
  look() {
    const { town } = window.game;
    let longest = 0;
    let all = 0;
    for (const steps = forecasting(town); ; ) {
      const [ms, step] = time(() => steps.next());
      longest = Math.max(longest, ms);
      all += ms;
      if (step.done) break;
    }
    return { all: round(all), longest, months: round(forecast(town).help.months) };
  },
};

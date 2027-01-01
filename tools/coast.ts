// The board of the coast: each building of the water on each map, at a good place and at a refused one, and the saved towns from before plan
// 38. Look at it after each change of a shore, a ship or a building at the water, and for each new map.
//   bun run build && bun tools/coast.ts <folder> [part of a name, or several with a comma] [--turns=0,1,2,3]
// Everything is finished at once and without its price, so that one sees the last stage.

import { mkdirSync } from 'node:fs';
import { BUILDINGS } from '../src/data/buildings';
import { HULL_KINDS, HULLS, isLaunch } from '../src/data/hulls';
import { FREE_MAPS } from '../src/data/maps';
import { GUESTS } from '../src/data/posts';
import { DEEP, TERRAIN } from '../src/data/terrain';
import { BUILDING_NAMES } from '../src/data/text';
import { SHIP_NAMES } from '../src/data/text/ships';
import { PARTNER_DEFS } from '../src/data/trade';
import { gapTo, placeProblem, tilesIn, whyNot } from '../src/sim/ground';
import { wayFromAnchor } from '../src/sim/offshore';
import { send } from '../src/sim/people';
import { postStageDone } from '../src/sim/posts';
import { loadTown } from '../src/sim/save';
import { watersBefore } from '../src/sim/shoreSide';
import { Town } from '../src/sim/town';
import type { Bld, Kind } from '../src/sim/types';
import { wayToEdge } from '../src/sim/water';
import { bestWater, hasWideWater } from '../src/sim/waters';
import { stagesOf } from '../src/sim/works';
import { GAME_PAGE, openBrowser } from './browser';

const args = process.argv.slice(2);
const [folder = '/tmp/coast', only = ''] = args.filter((one) => !one.startsWith('--'));
const turns = (args.find((one) => one.startsWith('--turns='))?.slice(8) ?? '0').split(',').map(Number);
const wanted = only.split(',').filter(Boolean);

interface Scene {
  name: string;
  says: string;
  town: Town;
  at: [x: number, y: number];
  /** The tool in the hand there, to see what the player hears. */
  tool?: Kind;
}
const KINDS: Kind[] = ['port', 'slip', 'quay', 'landing', 'weir', 'shorehut', 'oysterbed', 'pans'];
const middle = (kind: Kind, x: number, y: number): [number, number] => [
  x + BUILDINGS[kind].size / 2,
  y + BUILDINGS[kind].size / 2,
];
const fresh = (map: (typeof FREE_MAPS)[number]) => {
  const t = new Town(map, 'freePlay');
  t.state.money = 1e6;
  t.state.freePlay!.card = -1;
  return t;
};

/** All places of this kind, the nearest to the gate first. */
export function placesOf(t: Town, kind: Kind): [x: number, y: number][] {
  const { size, gate } = t.map;
  const [gx, gy] = [gate % size, Math.floor(gate / size)];
  const all: [number, number][] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if ([undefined, 'street'].includes(placeProblem(t, kind, x, y))) all.push([x, y]);
  return all.sort((a, b) => Math.hypot(a[0] - gx, a[1] - gy) - Math.hypot(b[0] - gx, b[1] - gy));
}
/** Stands there, ready in all its stages. Undefined if no street can come. */
export function finish(t: Town, kind: Kind, x: number, y: number): Bld | undefined {
  if (placeProblem(t, kind, x, y) === 'street') {
    const gap = gapTo(t, new Set(tilesIn(t, x, y, BUILDINGS[kind].size)));
    if (!gap) return undefined;
    t.pave(gap);
  }
  const b = placeProblem(t, kind, x, y) ? undefined : t.place(kind, x, y);
  if (!b) return undefined;
  b.site = 0;
  if (kind === 'port')
    while (b.work!.done < stagesOf(t, b).length) {
      b.work!.done++;
      postStageDone(t, b);
    }
  t.rebuild();
  return b;
}

/** Where somebody would try it, and hears no. */
const REFUSED: Partial<Record<Kind, [map: string, x: number, y: number][]>> = {
  port: [
    ['river-mouth', 44, 11],
    ['river-mouth', 30, 30],
    ['comum', 67, 55],
    ['comum', 60, 64],
  ],
  slip: [
    ['faesulae', 46, 1],
    ['arretium-open', 51, 4],
    ['comum', 60, 64],
  ],
  quay: [
    ['arretium-open', 61, 3],
    ['comum', 47, 65],
  ],
  oysterbed: [['river-mouth', 33, 23]],
};

function* scenes(): Generator<Scene> {
  for (const map of FREE_MAPS)
    for (const kind of KINDS) {
      const name = `good-${kind}-${map.key}`;
      if (!isWanted(name)) continue;
      const t = fresh(map);
      // A bed lies near a hut.
      if (kind === 'oysterbed')
        for (const [x, y] of placesOf(t, 'shorehut')) if (finish(t, 'shorehut', x, y)) break;
      const places = placesOf(t, kind);
      for (const [x, y] of places)
        if (finish(t, kind, x, y)) {
          yield {
            name,
            says: `${BUILDING_NAMES[kind]}, ${map.name} ${x},${y}. ${places.length} places`,
            town: t,
            at: middle(kind, x, y),
          };
          break;
        }
    }
  // A crooked coast: between the wet row and the dry one the ground of the port is half water and half land.
  for (const map of FREE_MAPS) {
    const name = `crooked-port-${map.key}`;
    if (!isWanted(name) || !hasWideWater(map)) continue;
    const t = fresh(map);
    const isMixed = ([x, y]: [number, number]) =>
      tilesIn(t, x, y, BUILDINGS.port.size).filter((tile) => DEEP.includes(map.terrain[tile])).length === 7;
    for (const [x, y] of placesOf(t, 'port').filter(isMixed))
      if (finish(t, 'port', x, y)) {
        yield {
          name,
          says: `Port on a crooked coast, ${map.name} ${x},${y}`,
          town: t,
          at: middle('port', x, y),
        };
        break;
      }
  }
  // Who comes by water, at the pier or at anchor.
  for (const map of FREE_MAPS)
    for (const { partner, post } of GUESTS[map.key]) {
      const name = `moored-${partner}-${map.key}`;
      if (post !== 'port' || !isWanted(name)) continue;
      const t = fresh(map);
      const [x, y] = placesOf(t, 'port').find((at) => finish(t, 'port', ...at))!;
      const port = t.listOf('port', ['port'])[0];
      const { vessel } = PARTNER_DEFS[partner];
      const way =
        vessel === 'grainship'
          ? wayFromAnchor(t, port)
          : wayToEdge(t, port, vessel === 'coaster' ? vessel : undefined);
      if (!way) continue;
      const w = send(t, 'barge', port.id, [...way].reverse(), {
        trip: { partner, year: 1, stops: [], load: {} },
        units: 60,
        carry: 'pottery',
      });
      Object.assign(w, { i: way.length - 1, wait: 500 });
      yield {
        name,
        says: `${vessel ?? 'barge'} of ${partner}, ${map.name} ${x},${y}`,
        town: t,
        at: middle('port', x, y),
      };
    }
  // A hull goes down.
  for (const map of FREE_MAPS)
    for (const kind of HULL_KINDS) {
      const name = `launch-${kind}-${map.key}`;
      if (!isWanted(name) || (kind === 'coaster' && !map.terrain.includes(TERRAIN.sea))) continue;
      const t = fresh(map);
      const isAtSea = ([x, y]: [number, number]) =>
        kind !== 'coaster' || bestWater(map, watersBefore(t, { kind: 'slip', x, y })) === 'sea';
      for (const [x, y] of placesOf(t, 'slip').filter(isAtSea)) {
        const b = finish(t, 'slip', x, y);
        if (!b) continue;
        b.hull = { kind };
        const done = HULLS[kind].steps.findIndex(isLaunch);
        b.work = { done, running: true, ticksLeft: 80, got: {} };
        b.staffed = true;
        yield {
          name,
          says: `${SHIP_NAMES[kind]} goes down, ${map.name} ${x},${y}`,
          town: t,
          at: middle('slip', x, y),
        };
        break;
      }
    }
  // The tool in the hand beside its first good place: the coast glows, and it slides there.
  for (const map of FREE_MAPS)
    for (const kind of ['port', 'slip'] as const) {
      const name = `hold-${kind}-${map.key}`;
      if (!isWanted(name)) continue;
      const t = fresh(map);
      const [[x, y]] = placesOf(t, kind);
      yield {
        name,
        says: `${BUILDING_NAMES[kind]} in the hand, ${map.name}`,
        town: t,
        at: middle(kind, x + 0.5, y + 0.5),
        tool: kind,
      };
    }
  for (const [kind, places] of Object.entries(REFUSED) as [Kind, [string, number, number][]][])
    for (const [key, x, y] of places) {
      const name = `refused-${kind}-${key}-${x}-${y}`;
      if (!isWanted(name)) continue;
      const t = fresh(FREE_MAPS.find((map) => map.key === key)!);
      yield {
        name,
        says: `${BUILDING_NAMES[kind]}, ${t.map.name} ${x},${y}: ${whyNot(t, kind, x, y)}`,
        town: t,
        at: middle(kind, x - 0.5, y - 0.5),
        tool: kind,
      };
    }
  for (const [name, { save }] of Object.entries(old)) {
    if (!isWanted(`old-${name}`)) continue;
    const t = loadTown(JSON.stringify(save)).town!;
    t.state.freePlay!.card = -1;
    for (const b of t.state.blds.filter(({ kind }) => kind === 'port' || kind === 'slip'))
      yield {
        name: `old-${name}-${b.kind}`,
        says: `An old town, ${t.map.name}: ${BUILDING_NAMES[b.kind]} at ${b.x},${b.y}`,
        town: t,
        at: middle(b.kind, b.x, b.y),
      };
  }
}
const isWanted = (name: string) => !wanted.length || wanted.some((part) => name.includes(part));
const zip = await Bun.file(new URL('../test/fixtures/coast-towns.json.gz', import.meta.url)).bytes();
const old: Record<string, { save: unknown }> = JSON.parse(new TextDecoder().decode(Bun.gunzipSync(zip)));

const SCREEN = { width: 1440, height: 900 };
const SHOT = { width: 620, height: 440 };
if (import.meta.main) {
  mkdirSync(folder, { recursive: true });
  const browser = await openBrowser();
  const shown: { file: string; says: string }[] = [];
  try {
    const page = await browser.newPage({ viewport: SCREEN });
    page.on('pageerror', (error) => console.error(String(error)));
    await page.goto(GAME_PAGE);
    await page.waitForFunction('Boolean(window.game)', undefined, { timeout: 20000 });
    for (const { name, says, town, at, tool } of scenes())
      for (const turn of turns) {
        await page.evaluate(`(async () => {
          game.open(${JSON.stringify(town.map.key)}, true);
          Object.assign(game.town.state, ${JSON.stringify(town.state)});
          game.town.map = { ...game.town.map, partners: ${JSON.stringify(town.map.partners)} };
          game.town.rebuild(true);
          game.setSpeed(0);
          await new Promise((r) => setTimeout(r, 250));
          for (let i = 0; i < ${turn}; i++) game.view.rotate(game.town, 1);
          game.view.centre(game.town, ${at[0]}, ${at[1]});
          await new Promise((r) => setTimeout(r, 900));
          ${tool ? `game.setTool(${JSON.stringify(tool)});` : ''}
        })()`);
        const [x, y] = [SCREEN.width / 2, SCREEN.height / 2];
        if (tool) await page.mouse.move(x, y, { steps: 2 });
        await page.waitForTimeout(tool ? 500 : 100);
        const file = `${folder}/${name}${turns.length > 1 ? `-${turn}` : ''}.png`;
        await page.screenshot({
          path: file,
          clip: { x: x - SHOT.width / 2, y: y - SHOT.height / 2 - 20, ...SHOT },
        });
        shown.push({ file, says: turns.length > 1 ? `${says} (side ${turn})` : says });
        console.log(file, says);
      }
    const board = await browser.newPage({ viewport: { width: 4 * 380 + 50, height: 800 } });
    const cells = await Promise.all(
      shown.map(async ({ file, says }) => {
        const picture = Buffer.from(await Bun.file(file).arrayBuffer()).toString('base64');
        return `<figure><img src="data:image/png;base64,${picture}"><figcaption>${says}</figcaption></figure>`;
      }),
    );
    await board.setContent(`<style>body{margin:10px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;font:14px sans-serif}
      figure{margin:0}img{width:100%}</style>${cells.join('')}`);
    await board.screenshot({ path: `${folder}/board.png`, fullPage: true });
  } finally {
    await browser.close();
  }
}

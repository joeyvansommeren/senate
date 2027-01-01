// Two people for each good and for some trades, more hands at a door, and builders on a site: who shows when.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import table from '../art/out/sprites.json';
import { BUILDINGS, SITE_TICKS } from '../src/data/buildings';
import { LOOKS } from '../src/data/cast';
import { ALL_GOODS } from '../src/data/goods';
import { VALLEY } from '../src/data/maps';
import { CARRIERS, porterOf } from '../src/data/porters';
import { MONTH } from '../src/data/year';
import { today } from '../src/sim/calendar';
import { tileAt } from '../src/sim/ground';
import { isPorter } from '../src/sim/porters';
import { newBuilding, Town } from '../src/sim/town';
import type { Bld, Kind, Walker } from '../src/sim/types';
import { lackingGoods, stepWorks } from '../src/sim/works';
import { hallLook } from '../src/view/hallState';
import { partsOfHall } from '../src/view/halls';
import { lookOf } from '../src/view/looks';
import { placesIn, staysIn } from '../src/view/pens';
import { lookOfWalker, roleOf } from '../src/view/people';
import { spriteName } from '../src/view/pictures';
import {
  CREWS,
  chooseCrew,
  groundOf,
  secondCrew,
  secondCrewSize,
  sweeper,
  type Worker,
  workCrew,
} from '../src/view/posts';
import { HALL_WORK, siteWorkOf } from '../src/view/siteWork';
import { sheetSnow } from '../src/view/snow';
import { carrierNow, cartTrip, lastStop, type Trip } from '../src/view/transfer';
import type { View } from '../src/view/view';
import { shoreCrew } from '../src/view/waterCrew';
import { liveFree } from './players/freeYears';
import { Steward, TRADES } from './players/steward';
import { during } from './switches';

/** Names of pictures ask only how the map is turned. */
const view = { turn: 0, fronts: new Map() } as View;
const names = new Set(Object.keys(table));
const SIDES = [0, 1, 2, 3];
const letterOf = (name: string) => /^(?:carrier|driver)([A-H])$/.exec(name)?.[1];

test('each good has the two people that the artist drew, and one house keeps its porter', () => {
  const drawn = /^SECOND = (\{.*\})$/m.exec(readFileSync('art/sizes.py', 'utf8'))![1];
  const second = JSON.parse(drawn.replaceAll("'", '"'));
  for (const good of ALL_GOODS) {
    if (!CARRIERS[good]) continue;
    expect(CARRIERS[good][1] as string, good).toBe(second[good]);
    const seen = new Set<string>();
    for (let house = 1; house < 40; house++) {
      const one = porterOf(good, house);
      expect(porterOf(good, house)).toEqual(one);
      expect(one.empty).toBe(`carrier${one.letter}`);
      seen.add(one.letter);
    }
    expect([...seen].sort()).toEqual([...CARRIERS[good]].sort());
  }
});

/** Four years of a town with many trades, and then half a year in which everybody is asked who he is. */
function halfYear(look: (t: Town, w: Walker) => void) {
  during({ porters: true }, () => {
    const mayor = new Steward(VALLEY, TRADES.mixed, { people: 900, wantsComfort: false });
    liveFree(mayor, 4);
    const { t } = mayor;
    for (let i = 0; i < 840 * 6; i++) {
      t.step();
      for (const w of t.state.walkers) look(t, w);
    }
  });
}

test('nobody changes at the door or on the way home, and each of the eight faces comes by: seven on foot, and all of them with a cart', () => {
  const men = new Map<number, Set<string>>();
  const trips = new Map<number, Trip>();
  const seen: Record<string, number> = {};
  let all = 0;
  let doors = 0;
  halfYear((t, w) => {
    const role = roleOf(t, w, t.bld(w.bld)?.kind ?? 'food');
    if (!t.state.tick || t.state.tick % 20 === 0) {
      all++;
      const letter =
        w.job !== 'cart'
          ? undefined
          : isPorter(t, w)
            ? porterOf(w.carry!, w.bld).letter
            : lookOfWalker(t, w, role).split(' ')[0];
      if (letter) seen[letter] = (seen[letter] ?? 0) + 1;
    }
    if (!isPorter(t, w)) return;
    const { empty, loaded } = porterOf(w.carry!, w.bld);
    expect(role).toBe(w.units ? loaded : empty);
    const man = men.get(w.id) ?? new Set();
    men.set(w.id, man.add(empty));
    const trip = cartTrip(t, w, trips.get(w.id), 0, !trips.has(w.id));
    trips.set(w.id, trip);
    const stop = lastStop(t, trip) ?? trip.stop;
    if (!stop?.onFoot) return;
    doors++;
    for (const pose of [0, 1, 2]) expect([empty, loaded]).toContain(carrierNow(stop, pose));
  });
  expect(men.size).toBeGreaterThan(20);
  expect(doors).toBeGreaterThan(20);
  for (const man of men.values()) expect(man.size).toBe(1);
  expect(Object.keys(seen).sort().join('')).toBe('ABCDEFGH');
  // With four faces one of them was a fifth of the whole street.
  for (const [letter, count] of Object.entries(seen)) expect(count / all, letter).toBeLessThan(0.13);
});

test('the second person of a trade, the other sweeper and six hands at a door all come by, and have their pictures', () => {
  const houses = Array.from({ length: 30 }, (_, i) => i + 1);
  const walk = (who: string) => SIDES.flatMap((side) => [0, 7].map((step) => `P${who}_${step}_${side}`));
  const all: string[] = [];
  for (const role of ['watchman', 'baker', 'builder']) {
    expect(new Set(houses.map((id) => lookOf(role, id))).size).toBe(2);
    all.push(...LOOKS[role].flatMap(walk));
  }
  const inCrews = Object.values(CREWS).flatMap(({ people, helper }) => [
    ...people,
    ...(helper ? [helper] : []),
  ]);
  for (const who of ['watchmanB', 'bakerB', 'builderB'])
    expect(
      inCrews.some((one) => one.who === who),
      who,
    ).toBe(true);
  const sweepers = houses.map((id) => sweeper({ kind: 'store', id }).does!);
  expect([...new Set(sweepers)].sort()).toEqual(['sweep', 'sweepB']);
  for (const does of new Set(sweepers))
    for (const beat of [0, 5]) all.push(...SIDES.map((side) => `P${does}_${beat}_${side}`));
  expect(new Set(houses.map((id) => lookOf('hand', id))).size).toBe(6);
  for (const hand of LOOKS.hand)
    for (const pose of [0, 1, 2]) all.push(...SIDES.map((side) => `Ptake${hand}_${pose}_${side}`));
  for (const look of LOOKS.cart) {
    const [driver, donkey] = look.split(' ');
    expect(letterOf(`driver${driver}`)).toBe(driver);
    all.push(...walk(`driver${driver}`), ...walk(`donkey${donkey}`));
  }
  expect(all.filter((name) => !names.has(name))).toEqual([]);
});

/** A building at its first works beside a street: a site, or a stage that runs with its goods and its builders. */
const street = () => {
  const t = new Town(VALLEY, 'freePlay');
  t.pave(Array.from({ length: 20 }, (_, i) => tileAt(t, 5 + i, 24)));
  return t;
};
function placed(t: Town, kind: Kind, more: Partial<Bld> = {}) {
  const b = Object.assign(newBuilding(t.state.next++, kind, 10, 25), { site: 0, staffed: true, ...more });
  t.state.blds.push(b);
  t.rebuild();
  return b;
}
const site = (t: Town, kind: Kind) => placed(t, kind, { site: SITE_TICKS[BUILDINGS[kind].size] - 5 });
function running(t: Town, kind: Kind) {
  const b = placed(t, kind);
  Object.assign(b.work!, { done: 0, running: true, crew: true, got: {} });
  for (const [good, units] of lackingGoods(b)) b.work!.got[good] = units;
  // A town without people sends nobody, so they are put here by hand.
  b.staffed = true;
  return b;
}
const SITES: Kind[] = ['mercury', 'hercules', 'minerva', 'jupiter', 'gateInn', 'port'];
const workOn = (t: Town, b: Bld) => siteWorkOf(t, b, spriteName(view, t, b));
const moversOf = (t: Town, b: Bld) => partsOfHall(hallLook(t, b)!, 0, 1).movers;
/** Everybody who shows at the site of this building, whoever draws him. */
const builders = (t: Town, b: Bld) =>
  b.kind === 'marketHall' ? moversOf(t, b).length : (workOn(t, b)?.people.length ?? 0);

test('builders and the smoke of their pot are there only while somebody is at work, as the rules say', () => {
  for (const kind of [...SITES, 'marketHall'] as Kind[]) {
    const t = street();
    expect(builders(t, site(t, kind)), `${kind}, a site`).toBeGreaterThan(0);
    t.state.blds.pop();
    const b = running(t, kind);
    const works = () => {
      const { ticksLeft } = b.work!;
      stepWorks(t, 5);
      return b.work!.ticksLeft < ticksLeft;
    };
    b.work!.ticksLeft = 500;
    const shows = (isThere: boolean, why: string) => {
      expect(works(), `${kind} ${why}: the rules`).toBe(isThere);
      expect(builders(t, b) > 0, `${kind} ${why}`).toBe(isThere);
    };
    shows(true, 'works');
    const { roads } = t.state;
    const before = [...roads];
    roads.fill(0);
    t.rebuild();
    b.staffed = b.work!.crew = true;
    shows(false, 'without a road');
    before.forEach((road, tile) => {
      roads[tile] = road;
    });
    t.rebuild();
    b.staffed = b.work!.crew = true;
    shows(true, 'with its road again');
    const { got } = b.work!;
    if (Object.keys(got).length) {
      b.work!.got = {};
      shows(false, 'without goods');
      b.work!.got = got;
    }
    b.paused = true;
    shows(false, 'stopped');
    b.paused = false;
    b.work!.running = false;
    expect(builders(t, b), `${kind} between two stages`).toBe(0);
  }
});

test('who works on a site stays inside it, and large sites have a fire', () => {
  for (const kind of SITES) {
    const t = street();
    const { people, fire } = workOn(t, running(t, kind))!;
    expect(!!fire, kind).toBe(BUILDINGS[kind].size > 3);
    for (const one of people) {
      for (const [x, y] of groundOf(one))
        expect(Math.max(Math.abs(x), Math.abs(y)), `${kind} ${one.who}`).toBeLessThanOrEqual(
          BUILDINGS[kind].size / 2,
        );
      expect(names.has(`P${one.does ?? one.who}_0_0`)).toBe(true);
    }
  }
});

test('the court of a market hall and of large baths shows its builders and the smoke in pictures that exist', () => {
  for (const make of [
    (t: Town) => site(t, 'marketHall'),
    (t: Town) => running(t, 'marketHall'),
    (t: Town) => site(t, 'largeBaths'),
  ]) {
    const t = street();
    const b = make(t);
    const shown = moversOf(t, b).map((mover) => mover(0)!);
    expect(shown.length).toBe(HALL_WORK.people.length + 1);
    for (const { name, plume } of shown) expect(plume || names.has(name), name).toBeTruthy();
  }
});

/** The nearest that two of them come to each other on all of their ways. */
function nearest(one: Worker, other: Worker) {
  const taken = groundOf(other);
  return Math.min(...groundOf(one).flatMap(([x, y]) => taken.map(([a, c]) => Math.hypot(x - a, y - c))));
}
const APART = 0.4;

test('nobody at a site walks through another one, of his own crew or of the second one', () => {
  for (const kind of [...SITES, 'aqueduct', 'temple', 'marketHall'] as Kind[]) {
    const t = street();
    const own = SITES.includes(kind) ? workOn(t, running(t, kind))!.people : workCrew(kind);
    const first = kind === 'marketHall' ? HALL_WORK.people : own;
    const second = chooseCrew(secondCrew(kind), first, () => true);
    expect(second.length, kind).toBeGreaterThanOrEqual(secondCrewSize(kind));
    const all = [...first, ...second];
    all.forEach((one, i) => {
      for (const other of all.slice(i + 1))
        expect(nearest(one, other), `${kind}: ${one.who} and ${other.who}`).toBeGreaterThan(APART - 1e-6);
    });
    // One side is closed: others take their places, and they keep apart too.
    const open = chooseCrew(secondCrew(kind), first, ({ at: [x] }) => x > -BUILDINGS[kind].size / 2);
    open.forEach((one, i) => {
      for (const other of open.slice(i + 1)) expect(nearest(one, other), kind).toBeGreaterThan(APART - 1e-6);
    });
  }
});

test('who goes to and fro before a workplace goes round the others, and the watchmen do not stand in each other', () => {
  for (const [kind, { people, helper, isInside }] of Object.entries(CREWS)) {
    const all = [...people.slice(isInside ? 1 : 0), ...(helper ? [helper] : [])];
    all.forEach((one, i) => {
      for (const other of all.slice(i + 1))
        if (one.to || other.to || kind === 'watch')
          expect(nearest(one, other), `${kind}: ${one.who} and ${other.who}`).toBeGreaterThan(APART - 1e-6);
    });
  }
});

test('a finished building is skipped before anybody reads the name of its picture', () => {
  const t = street();
  const done = placed(t, 'bakery');
  const temple = placed(t, 'minerva');
  temple.work!.running = false;
  const name = new Proxy({} as object, {
    get: () => {
      throw new Error('The name was read');
    },
  });
  for (const b of [done, temple]) expect(siteWorkOf(t, b, name as unknown as string)).toBeUndefined();
  // And two questions about a crew have one answer.
  expect(workCrew('minerva')).toBe(workCrew('minerva'));
  expect(secondCrew('minerva')).toBe(secondCrew('minerva'));
});

test('who rakes the pans stands in the white ones, and before there is salt somebody looks at the gates', () => {
  const t = new Town(VALLEY, 'freePlay');
  const pans = placed(t, 'pans');
  const inMonth = (month: number) => {
    while (today(t).month !== month) t.state.tick += MONTH / 2;
    return shoreCrew(t, pans, 0);
  };
  for (const [month, rakers] of [
    [6, 2],
    [7, 2],
    [8, 3],
  ]) {
    const crew = inMonth(month);
    expect(crew.map(({ does }) => does)).toEqual(Array(rakers).fill('panrake'));
    // The last row is white from June on. The one before it is white when the heaps stand there.
    expect(crew.filter(({ at: [x] }) => x > 0.5).length).toBe(2);
  }
  for (const month of [4, 5])
    expect(inMonth(month).map(({ who, does }) => [who, does])).toEqual([['manC', undefined]]);
  for (const side of SIDES) {
    view.turn = side;
    expect(spriteName(view, t, pans)).toBe(
      `pans_1_0_${(Number(spriteName({ ...view, turn: 0 } as View, t, pans).at(-1)) + side) % 4}`,
    );
  }
  view.turn = 0;
});

test('both who stir the sauce look at a vat, and nobody stands on the roof from behind', () => {
  const t = new Town(VALLEY, 'freePlay');
  const yard = placed(t, 'sauceyard');
  expect(shoreCrew(t, yard, 0).map(({ looks }) => looks)).toEqual([0, 0]);
  expect(SIDES.map((side) => shoreCrew(t, yard, side).length).sort()).toEqual([1, 1, 2, 2]);
});

test('a few of a herd stay in by day: always the same ones, never more than one in four, and each has its place', () => {
  for (const kind of ['sheep', 'pigs'] as const)
    for (let house = 1; house < 12; house++)
      for (let count = 1; count <= placesIn(kind); count++) {
        const stay = staysIn(kind, house, count);
        expect(stay.size).toBeLessThanOrEqual(Math.min(count / 4, kind === 'sheep' ? 2 : 3));
        expect(stay).toEqual(staysIn(kind, house, count));
        for (const animal of stay) expect(animal).toBeLessThan(count);
      }
  expect(staysIn('sheep', 1, 12).size).toBe(2);
  expect(staysIn('pigs', 1, 8).size).toBe(2);
});

test('open ground takes snow in closed patches, and only a colour that is no leaf', () => {
  const { header, main } = sheetSnow(4);
  expect(header).toContain('float snowDrift(ivec2 at)');
  expect(main).toMatch(/bool isGround = isRoof && KIND\[number\] != 1 [^;]*isBitAt\(at, sheet, 16\);/);
  // Ground comes before the roofs: else it gets their grain.
  expect(main.indexOf('if (isGround)')).toBeLessThan(main.indexOf('else if (isRoof)'));
});

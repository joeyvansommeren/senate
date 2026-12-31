import { expect, test } from 'bun:test';
import { COMUM, RIVER_MOUTH, VALLEY } from '../src/data/maps';
import { PROGRAMME, THEATRE_WORDS } from '../src/data/text/theatre';
import { THEATRE } from '../src/data/theatre';
import { saveTown } from '../src/sim/save';
import { freePlayTools } from '../src/sim/story/tools';
import { slopesOf, theatreBack } from '../src/sim/theatreLand';
import { buildTheatre, goodSlopes, proposeTheatre, theatreNear } from '../src/sim/theatrePlan';
import { Town } from '../src/sim/town';
import { during, playWith } from './switches';

playWith({ theatre: true, stone: true });

test('each map has slopes near its people, apart from each other, and looking changes nothing', () => {
  for (const map of [VALLEY, RIVER_MOUTH, COMUM]) {
    const t = new Town(map, 'freePlay');
    const before = saveTown(t);
    const slopes = goodSlopes(t);
    expect(slopes.length).toBeGreaterThan(2);
    for (const { x, y } of slopes) {
      expect(['north', 'east', 'south', 'west']).toContain(theatreBack(map, x, y)!);
      expect(proposeTheatre(t, x, y)!.problem).toBe('');
    }
    for (const a of slopes)
      for (const b of slopes)
        if (a !== b) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThan(THEATRE.side);
    expect(saveTown(t)).toEqual(before);
  }
});

test('the pointer finds the slope under it, and the click builds street and ground as one step', () => {
  const t = new Town(VALLEY, 'freePlay');
  const [slope] = goodSlopes(t);
  const tile = (slope.y + 2) * t.map.size + slope.x + 2;
  expect(theatreNear(t, tile)).toEqual(slope);
  const look = () => [t.state.money, [...t.state.roads], t.state.blds.map((b) => b.kind)];
  const before = look();
  const plan = proposeTheatre(t, slope.x, slope.y)!;
  expect(plan.street.length).toBeGreaterThan(0);
  expect(plan.saves).toContain('hill');
  expect(buildTheatre(t, plan)?.work).toMatchObject({ done: 0, running: true });
  // The card says the whole price, and the click takes no more.
  expect(before[0]).toBe(t.state.money + plan.coins);
  // One is enough, and then no ground is good.
  expect(goodSlopes(t)).toEqual([]);
  expect(proposeTheatre(t, slope.x, slope.y + 6)!.problem).not.toBe('');
  expect(t.undo()).toBeTrue();
  expect(look()).toEqual(before);
});

test('too few coins build nothing', () => {
  const t = new Town(VALLEY, 'freePlay');
  t.state.money = t.creditLimit;
  const [{ x, y }] = goodSlopes(t);
  const plan = proposeTheatre(t, x, y)!;
  expect(plan.problem).toBe('');
  expect(plan.short).toBe(plan.coins);
  expect(buildTheatre(t, plan)).toBeNull();
});

test('the tool comes with the size of the town, and never without the switch', () => {
  const t = new Town(VALLEY, 'freePlay');
  expect(freePlayTools(t)).not.toContain('theatre');
  const [{ x, y }] = goodSlopes(t);
  buildTheatre(t, proposeTheatre(t, x, y)!);
  expect(freePlayTools(t)).toContain('theatre');
  during({ theatre: false }, () => expect(freePlayTools(t)).not.toContain('theatre'));
});

test('the words name a district only when there is one, and no shop that sold nothing', () => {
  const last = {
    tick: 0,
    show: 'play',
    run: 1,
    feeling: 'glad',
    locals: 40,
    strangers: 0,
    sales: 0,
  } as const;
  const none = [{ name: '', people: 40 }];
  const some = [{ name: 'Velabrus', people: 30 }, ...none.map((one) => ({ ...one, people: 10 }))];
  expect(PROGRAMME.was({ ...last, districts: none }, 'June')).toBe('A play in June. 40 came.');
  expect(THEATRE_WORDS.report({ ...last, districts: none }, 0)).toStartWith('40 came. At the well');
  expect(THEATRE_WORDS.report({ ...last, districts: some }, 0)).toStartWith('40 came, most from Velabrus. ');
  expect(PROGRAMME.ready(['Coins', 'Wood', 'Hands'])).toBe('Coins, wood and hands are ready');
  expect(PROGRAMME.ready(['Wood'])).toBe('Wood is ready');
});

test('the place of the council is white, and the pointer over it takes exactly that place', () => {
  const t = new Town(VALLEY, 'freePlay');
  const last = slopesOf(VALLEY)
    .filter(({ x, y }) => !proposeTheatre(t, x, y)!.problem)
    .at(-1)!;
  expect(goodSlopes(t)).not.toContainEqual(last);
  const place = last.y * t.map.size + last.x;
  t.state.freePlay!.council = { asks: [{ work: 'theatre', place }] } as never;
  expect(goodSlopes(t)[0]).toEqual(last);
  expect(theatreNear(t, place + 2 * t.map.size + 3)).toEqual(last);
});

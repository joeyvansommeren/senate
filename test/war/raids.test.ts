import { describe, expect, test } from 'bun:test';
import { Journal, replay } from '../../src/blackbox/replay';
import { FREE_MAPS, VALLEY } from '../../src/data/maps';
import { partnersOf } from '../../src/data/trade';
import { LOTS, PIECES_OF_ARMS, WAR_KINDS } from '../../src/data/war/pieces';
import { ANSWER, FALLEN, MOURNING, RAIDS } from '../../src/data/war/rules';
import { MONTH } from '../../src/data/year';
import { today } from '../../src/sim/calendar';
import { placeProblem } from '../../src/sim/ground';
import { loadTown, saveTown } from '../../src/sim/save';
import { countWorkers, paidHands, planStaff } from '../../src/sim/staff';
import { freePlayTools } from '../../src/sim/story/tools';
import { Town } from '../../src/sim/town';
import { mostLoads } from '../../src/sim/trade';
import type { Good } from '../../src/sim/types';
import { bandProblem, dropBand, formBand, whatStops } from '../../src/sim/war/bands';
import { fightOf, finishFight, readRaid, tellBands } from '../../src/sim/war/battle';
import { drillLeft, isReady, mournedAt, settingOf, warOf } from '../../src/sim/war/book';
import { oddsOf } from '../../src/sim/war/odds';
import {
  answerProblem,
  answerRaid,
  loadsFor,
  priceOfPeace,
  raidOf,
  sendRaid,
  talkNeeds,
} from '../../src/sim/war/raids';
import { chooseWar } from '../../src/sim/war/setting';
import { rulesWithWares } from '../../src/sim/wares';
import { during } from '../switches';
import { live, readyTown, run, untilFight, warTown } from './war-town';

const fresh = () => {
  const t = new Town(VALLEY, 'freePlay');
  t.state.freePlay!.card = -1;
  return t;
};
const read = (text: string) => {
  const { town } = loadTown(text);
  if (!town) throw new Error('This town does not open');
  return town;
};

describe('peace, raids or wars', () => {
  test('a town at peace is byte for byte the town that it was without the rule', () => {
    const plain = during({ war: false }, () => {
      const t = fresh();
      run(t, 3 * MONTH);
      return saveTown(t);
    });
    const t = fresh();
    chooseWar(t, 'raids');
    chooseWar(t, 'peace');
    run(t, 3 * MONTH);
    expect(saveTown(t)).toBe(plain);
    expect(t.state.freePlay!.war).toBeUndefined();
    expect(freePlayTools(t).some((tool) => (WAR_KINDS as string[]).includes(tool))).toBe(false);
    for (const kind of WAR_KINDS) expect(placeProblem(t, kind, 20, 20)).toBe('closed');
    expect(t.rules.goods).not.toContain('iron');
  });

  test('the story, the scenarios and a town without the rule cannot choose', () => {
    const story = new Town(VALLEY, 'story');
    chooseWar(story, 'wars');
    expect(settingOf(story)).toBe('peace');
    during({ war: false }, () => {
      const t = fresh();
      chooseWar(t, 'wars');
      expect(t.state.freePlay!.war).toBeUndefined();
    });
  });

  test('raids wait for the first of January, and peace begins at once', () => {
    const t = fresh();
    run(t, MONTH);
    chooseWar(t, 'raids');
    expect(settingOf(t)).toBe('peace');
    while (today(t).month !== 1) run(t, 1);
    run(t, 2);
    expect(settingOf(t)).toBe('raids');
    expect(warOf(t)!.since).toBe(t.month());
    chooseWar(t, 'peace');
    expect(settingOf(t)).toBe('peace');
  });
  test('who changes his mind before January leaves no trace', () => {
    const t = fresh();
    run(t, MONTH);
    const before = saveTown(t);
    chooseWar(t, 'raids');
    chooseWar(t, 'peace');
    expect(saveTown(t)).toBe(before);
  });
  test('with peace those on the way turn round, the bands go home, and arms stay', () => {
    const t = readyTown(32, 12);
    run(t, 1);
    chooseWar(t, 'peace');
    const book = warOf(t)!;
    expect(book.coming).toBeUndefined();
    expect(book.past.at(-1)!.how).toBe('left');
    expect(book.bands).toEqual([]);
    expect(book.pieces).toMatchObject({ shields: 32, blades: 16 });
  });
});

describe('who comes', () => {
  test('nobody comes to a young town, and each raid is told a year before, never in the harvest', () => {
    const { t } = warTown();
    for (let i = 0; i < 80 && !raidOf(t); i++) live(t, 1);
    const raid = raidOf(t)!;
    expect(raid.told).toBeGreaterThanOrEqual(RAIDS.notBefore);
    expect(raid.due - raid.told).toBe(RAIDS.told.cause);
    // The town began in March, and the day comes in the same month of the year.
    expect(RAIDS.never).not.toContain(((2 + raid.due) % 12) + 1);
    expect(answerProblem(t, raid, 'pay')).toBe('early');
  });
  test('nobody comes to a small town', () => {
    const { t: small } = warTown();
    live(small, 40, 1);
    expect(raidOf(small)).toBeUndefined();
  });

  test('money, work or an open door: each answer ends it as it says', () => {
    const paid = readyTown(32, 2);
    const price = priceOfPeace(paid, raidOf(paid)!);
    const { money } = paid.state;
    expect(price).toBe(290);
    expect(answerRaid(paid, 'pay')).toBe(true);
    expect(paid.state.money).toBe(money - price);
    expect(raidOf(paid)).toBeUndefined();
    sendRaid(paid, 2, 32);
    expect(priceOfPeace(paid, raidOf(paid)!)).toBeGreaterThan(price);

    const open = readyTown(32, 1);
    expect(answerRaid(open, 'give')).toBe(true);
    const aim = raidOf(open)!.aim;
    const there = () => Object.values(open.bld(aim)!.stock).reduce((sum, n) => sum + n, 0);
    const day = MONTH + RAIDS.day - 1;
    while (open.state.tick < day) run(open, 1);
    const before = there();
    run(open, 1);
    expect(before - there()).toBeWithin(8 * 20 - 2, 8 * 20 + 2);
    expect(warOf(open)!.past.at(-1)).toMatchObject({ how: 'give', loads: 8 });
    expect(warOf(open)!.stone).toEqual([]);

    const talk = readyTown(16, 9);
    expect(answerProblem(talk, raidOf(talk)!, 'talk')).toBe('talk');
    for (let x = 5; x < 13; x += 2) talk.place('plot', x, 31);
    const { plots, food } = talkNeeds(talk, raidOf(talk)!);
    expect(plots).toEqual({ now: 4, wants: 4 });
    talk.bld(raidOf(talk)!.aim)!.stock.grain = 20000;
    expect(food.wants).toBe(ANSWER.talk.food);
    expect(answerRaid(talk, 'talk')).toBe(true);
    expect(talk.state.walkers.filter(({ job }) => job === 'mover')).toHaveLength(4);
    expect(raidOf(talk)).toBeUndefined();
  });

  test('who says nothing has a captain who does', () => {
    const t = readyTown(32, 2);
    run(t, MONTH + RAIDS.looksAt + 1);
    expect(raidOf(t)!.answer).toBe('go');
    expect(warOf(t)!.bands.every((b) => b.called)).toBe(true);
    const { t: bare } = warTown();
    sendRaid(bare, 1, 32);
    run(bare, RAIDS.looksAt + 1);
    expect(raidOf(bare)!.answer).toBe('give');
  });
});

describe('bands', () => {
  test('sixteen men with a home and a trade, one for each floor, and nobody in two bands', () => {
    const { t, homes } = warTown();
    expect(formBand(t, 'levy')!.men).toHaveLength(16);
    formBand(t, 'spearman');
    const men = warOf(t)!.bands.flatMap((b) => b.men);
    expect(men).toHaveLength(32);
    for (const home of homes)
      expect(men.filter((man) => man.home === home.id).length).toBeLessThanOrEqual(home.floors);
    expect(bandProblem(t, 'levy')).toBe('full');
    expect(warOf(t)!.bands.map((b) => b.sign)).toEqual([0, 1]);
  });

  test('called men are missing at work and still paid, and the panel says before that what stops', () => {
    const t = readyTown();
    const { bands } = warOf(t)!;
    const before = saveTown(t);
    const workers = countWorkers(t);
    const stops = whatStops(t, bands);
    expect(saveTown(t)).toBe(before);
    const staffed = planStaff(t).staffed.size;
    const paid = paidHands(t);
    run(t, RAIDS.looksAt + 1);
    expect(countWorkers(t)).toBe(workers - 32);
    expect(planStaff(t).staffed.size).toBeLessThanOrEqual(staffed - stops.length + 1);
    expect(paidHands(t)).toBeGreaterThanOrEqual(paid);
  });

  test('the shops make what a band lacks, from loads of the store, and rest after that', () => {
    const { t } = warTown();
    formBand(t, 'spearman');
    const band = warOf(t)!.bands[0];
    for (let i = 0; i < 14 && !isReady(band); i++) live(t, 1);
    expect(isReady(band)).toBe(true);
    expect(band.arms).toEqual({ shields: 16, blades: 16 });
    expect(drillLeft(band)).toBe(0);
    for (const kind of ['shieldshop', 'warsmithy'] as const) {
      const shop = t.state.blds.find((b) => b.kind === kind)!;
      expect(shop.lot).toBeUndefined();
      expect(shop.staffed).toBe(false);
    }
    dropBand(t, band.id);
    expect(warOf(t)!.pieces).toMatchObject({ shields: 16, blades: 16 });
  });
});

describe('the first word is early enough', () => {
  test('nothing in the arms of a band comes only out of the town itself', () => {
    for (const map of FREE_MAPS) {
      const { rules } = new Town(map, 'freePlay');
      const goods = new Set(PIECES_OF_ARMS.flatMap((piece) => Object.keys(LOTS[piece].goods) as Good[]));
      for (const good of goods)
        expect(
          good === 'wood' ||
            partnersOf(map).some((one) =>
              mostLoads({ rules: rulesWithWares(rules, ['iron']) }, one, good, 'buy'),
            ),
          `${good} at ${map.key}`,
        ).toBe(true);
    }
  });
  test('iron for a smith who waits comes on the second cart, when grain fills each first one', () => {
    const { t } = warTown();
    const store = t.state.blds.find(({ kind }) => kind === 'store')!;
    delete store.stock.iron;
    // An empty granary: then grain fills the cart of each month.
    t.state.blds.find(({ kind }) => kind === 'granary')!.stock.grain = 0;
    t.state.money = 5000;
    const seller = partnersOf(t.map).find((one) => mostLoads(t, one, 'iron', 'buy'))!;
    for (const good of ['grain', 'iron'] as const)
      expect(t.setTrade(seller, good, { kind: 'buy', loads: good === 'grain' ? 60 : 1 })).toBe('');
    formBand(t, 'spearman');
    live(t, 5);
    expect(warOf(t)!.bands[0].arms.blades).toBe(16);
  });
});

describe('the day', () => {
  test('the calendar stands still, and the end is the same with a save in each beat and without the picture', () => {
    const one = readyTown(48);
    untilFight(one);
    const start = saveTown(one);
    const { tick } = one.state;
    while (fightOf(one)) {
      run(one, 1);
      expect(one.state.tick).toBe(tick);
    }
    const quick = read(start);
    finishFight(quick);
    expect(quick.state).toEqual(one.state);
    let saved = read(start);
    while (fightOf(saved)) {
      run(saved, 53);
      saved = read(saveTown(saved));
    }
    expect(warOf(saved)!.past.at(-1)).toEqual(warOf(one)!.past.at(-1));
    expect(warOf(saved)!.stone).toEqual(warOf(one)!.stone);
  });

  test('losses are people: names on the stone, one hand less at home, who is hurt comes back', () => {
    let died = 0;
    let hurt = 0;
    for (let seed = 1; seed < 25; seed++) {
      const t = readyTown(48);
      raidOf(t)!.seed = seed * 7919;
      const workers = countWorkers(t);
      untilFight(t);
      finishFight(t);
      const book = warOf(t)!;
      const past = book.past.at(-1)!;
      died += past.ours!.died;
      hurt += past.ours!.hurt;
      expect(past.ours!.died).toBeLessThanOrEqual(past.ours!.called / FALLEN.mostDead);
      expect(book.stone).toHaveLength(past.ours!.died);
      expect(book.hurt).toHaveLength(past.ours!.hurt);
      expect(countWorkers(t)).toBe(workers - past.ours!.died - past.ours!.hurt);
      expect(book.bands.every((b) => !b.called && b.skill === 1)).toBe(true);
      for (const man of book.stone) expect(mournedAt(t, man.home)).toBeDefined();
      if (past.how !== 'won') expect(past.loads!).toBeLessThanOrEqual(loadsFor({ men: 48 } as never));
      if (seed > 1) continue;
      run(t, (FALLEN.months + 1) * MONTH);
      expect(warOf(t)!.hurt).toEqual([]);
      run(t, MOURNING * MONTH);
      for (const man of warOf(t)!.stone) expect(mournedAt(t, man.home)).toBeUndefined();
      expect(warOf(t)!.stone).toHaveLength(past.ours!.died);
    }
    expect(died).toBeGreaterThan(0);
    expect(hurt).toBeGreaterThan(died);
  }, 30_000);

  test('drawing back is an answer too', () => {
    const t = readyTown(48);
    untilFight(t);
    tellBands(t, 'back');
    finishFight(t);
    expect(warOf(t)!.past.at(-1)!.how).toBe('home');
    readRaid(t);
    expect(warOf(t)!.past.at(-1)!.isNew).toBeUndefined();
  });

  test('the word for the odds is true: likely is won more often than unlikely', () => {
    const wins = (men: number, bands: number) => {
      let won = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const t = readyTown(men);
        if (bands < 2) dropBand(t, warOf(t)!.bands[0].id);
        raidOf(t)!.seed = seed * 104729;
        untilFight(t);
        finishFight(t);
        if (warOf(t)!.past.at(-1)!.how === 'won') won++;
      }
      return won / 12;
    };
    const t = readyTown(32);
    const { bands } = warOf(t)!;
    expect(oddsOf(t, raidOf(t)!, bands)!.odds).toBe('sure');
    expect(wins(32, 2)).toBeGreaterThan(0.85);
    expect(oddsOf(t, raidOf(t)!, bands.slice(1))!.odds).toBe('hopeless');
    expect(wins(32, 1)).toBeLessThan(0.15);
  });

  test('the black box plays a fight again, with an order in the middle of it', () => {
    const t = readyTown(48);
    while (t.state.tick < MONTH + RAIDS.day - 2) run(t, 1);
    const journal = new Journal(t);
    const step = (n: number) => {
      for (let i = 0; i < n; i++) {
        t.step();
        journal.stepped();
      }
    };
    step(300);
    expect(fightOf(t)).toBeDefined();
    journal.record(() => tellBands(t, 'back'));
    step(100);
    expect(replay(journal.snapshot()).state).toEqual(t.state);
    journal.record(() => finishFight(t));
    // At once, and not only after the next tick of the town.
    expect(replay(journal.snapshot()).state).toEqual(t.state);
    step(30);
    expect(replay(journal.snapshot()).state).toEqual(t.state);
  });
});

describe('a saved town', () => {
  test('opens with a raid, a fight and a stone, and goes on the same', () => {
    const t = readyTown(48, 3);
    run(t, MONTH);
    const goesOn = (ticks: number) => {
      const copy = read(saveTown(t));
      expect(copy.state).toEqual(t.state);
      run(t, ticks);
      run(copy, ticks);
      expect(copy.state).toEqual(t.state);
    };
    expect(raidOf(t)).toBeDefined();
    goesOn(200);
    untilFight(t);
    goesOn(300);
    expect(fightOf(t)).toBeDefined();
    finishFight(t);
    // Somebody died, or there would be nothing to look at.
    warOf(t)!.stone.push({ ...warOf(t)!.bands[0].men[0], month: t.month(), pension: true });
    expect(raidOf(t)).toBeUndefined();
    goesOn(13 * MONTH);
    expect(warOf(t)!.stone.length).toBeGreaterThan(0);
  });
  test('what makes no sense goes, and the town stays', () => {
    const t = readyTown(48);
    untilFight(t);
    // biome-ignore lint/suspicious/noExplicitAny: these are damaged on purpose.
    const breaks: ((war: any) => void)[] = [
      (war) => (war.setting = 'glory'),
      (war) => (war.bands = 'many'),
      (war) => (war.bands[0].men[0].home = -4),
      (war) => (war.coming.who = 'martians'),
      (war) => (war.coming.aim = 999999),
      (war) => (war.fight.bands[0].x = 1e9),
      (war) => (war.fight.bands[0].unit = 'dragon'),
      (war) => (war.fight.wide = 0),
      (war) => (war.pieces = null),
      (war) => (war.stone = [{ month: 1 }]),
      (war) => (war.past = [{ how: 'won' }]),
      (war) => delete war.steps,
    ];
    for (const spoil of breaks) {
      const save = JSON.parse(saveTown(t));
      spoil(save.state.freePlay.war);
      const { town } = loadTown(JSON.stringify(save));
      expect(town).not.toBeNull();
      run(town!, 2 * MONTH);
    }
  });
});

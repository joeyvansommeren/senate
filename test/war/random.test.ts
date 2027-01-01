// A player without a plan in a town that knows raids: bands, answers, fights and settings in any order, with every law of the town asked
// after each tick, and a save now and then.
import { expect, test } from 'bun:test';
import { WAR_KINDS } from '../../src/data/war/pieces';
import { OUR_UNITS, UNITS } from '../../src/data/war/units';
import { MONTH } from '../../src/data/year';
import { loadTown, saveTown } from '../../src/sim/save';
import { dealPieces, dropBand, formBand } from '../../src/sim/war/bands';
import { finishFight, hasBegun, tellBands } from '../../src/sim/war/battle';
import { isArmed, warOf } from '../../src/sim/war/book';
import { answerPensions, pensionAsks } from '../../src/sim/war/pension';
import { buyRoad, offerPeace } from '../../src/sim/war/quarrel';
import { answerRaid, chooseField, fieldsFor, raidOf, sendRaid } from '../../src/sim/war/raids';
import { chooseWar } from '../../src/sim/war/setting';
import { buildWalls, wallsOf } from '../../src/sim/war/walls';
import { add } from '../god-town';
import { TownLaw } from '../law';
import { LAWS } from '../laws';
import { leaveTheRoad, planRing, toHold } from './ring';
import { anyOrder, anyWall, warTown } from './war-town';

function dice(seed: number) {
  let now = seed;
  return (most: number) => {
    now = (Math.imul(now, 1103515245) + 12345) & 0x7fffffff;
    return (now >> 8) % most;
  };
}
test('nothing that a player does breaks a law of the town', () => {
  const met: Record<string, number> = {};
  const count = (what: string) => {
    met[what] = (met[what] ?? 0) + 1;
  };
  for (let seed = 1; seed <= 8; seed++) {
    const roll = dice(seed * 7919);
    const { t } = warTown(seed % 2 ? 'raids' : 'wars');
    if (seed > 4) {
      // A closed ring, which he pulls about from then on.
      t.state.money = 20_000;
      leaveTheRoad(t);
      buildWalls(t, planRing(t, toHold(t), 0)!);
      for (const w of wallsOf(t)) w.ticksLeft = 0;
      t.rebuild(true);
    }
    add(t, 'signaltower', 12, 23);
    t.rebuild(true);
    // One band is ready from the first day, so that there is somebody to fight.
    const first = formBand(t, 'spearman')!;
    first.drill = 4;
    warOf(t)!.pieces.shields += 16;
    warOf(t)!.pieces.blades += 16;
    dealPieces(t);
    const law = new TownLaw(t, LAWS);
    const ask = (all: boolean) => {
      const [wrong] = law.check(all);
      if (wrong) throw new Error(`seed ${seed}, tick ${t.state.tick}: ${wrong}`);
    };
    // First one fight that somebody can win, and then the dice.
    if (seed <= 4) {
      sendRaid(t, 1, 16);
      answerRaid(t, 'go');
      ask(true);
      for (let n = 0; n < 2 * MONTH && !warOf(t)!.fight; n++) {
        t.step();
        ask(false);
      }
      finishFight(t);
      ask(true);
    }
    for (let i = 0; i < 60; i++) {
      const book = warOf(t)!;
      const what = roll(9);
      if (book.fight) {
        // Now and then the captain leads it to the end.
        if (!hasBegun(book.fight) && !roll(3)) finishFight(t);
        // He gives orders all the time, and most of them make no sense.
        for (let n = roll(12); n > 0 && book.fight; n--) {
          anyOrder(t, roll);
          for (let k = roll(60); k > 0; k--) {
            t.step();
            ask(false);
          }
        }
        if (what < 2) tellBands(t, 'back');
        else if (what < 5) finishFight(t);
        count('fight');
      } else if (what < 2 && isArmed(t)) {
        const unit = OUR_UNITS[roll(OUR_UNITS.length)];
        const band = formBand(t, unit);
        if (band) {
          for (const piece of UNITS[unit].pieces) book.pieces[piece] += 16;
          band.drill = 4;
          dealPieces(t);
          count('band');
        }
      } else if (what === 2 && book.bands.length && !roll(4)) dropBand(t, book.bands[0].id);
      else if (what < 6 && isArmed(t) && !raidOf(t))
        sendRaid(t, 1 + roll(3), 16 * (1 + roll(2)), (['road', 'unpaid', 'valley'] as const)[roll(3)]);
      else if (what === 6 && !roll(5)) chooseWar(t, (['peace', 'raids', 'wars'] as const)[roll(3)]);
      else if (what === 7) {
        const kind = WAR_KINDS[roll(WAR_KINDS.length)];
        const b = t.state.blds.find((one) => one.kind === kind);
        if (b && roll(2)) t.pause(b.id, !b.paused);
      } // Who sits before the gate is mostly left alone, else he never goes home.
      else if (raidOf(t) && (raidOf(t)!.waits === undefined || !roll(8)))
        answerRaid(t, (['talk', 'pay', 'go', 'shut', 'shut', 'give'] as const)[roll(6)]);
      const raid = raidOf(t);
      const fields = raid && !book.fight ? fieldsFor(t, raid) : [];
      if (fields.length && chooseField(t, fields[roll(fields.length)].middle)) count('field');
      if (!roll(6) && offerPeace(t)) count('peace');
      if (!roll(6) && buyRoad(t)) count('road');
      if (pensionAsks(t).length && !roll(4)) {
        answerPensions(t, !!roll(2));
        count('pension');
      }
      if (!roll(seed > 4 ? 12 : 3) && anyWall(t, roll)) count('wall');
      ask(true);
      const steps = roll(3) ? roll(MONTH) : roll(60);
      for (let n = 0; n < steps; n++) {
        t.step();
        ask(false);
      }
      if (!roll(12)) {
        const { town } = loadTown(saveTown(t));
        expect(town?.state).toEqual(t.state);
      }
    }
    for (const { how } of warOf(t)!.past) count(how);
  }
  for (const what of ['band', 'fight', 'won', 'lost', 'give', 'pay', 'wall', 'shut', 'field'])
    expect(met[what] ?? 0, what).toBeGreaterThan(0);
}, 240_000);

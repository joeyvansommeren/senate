import { expect, test } from 'bun:test';
import { scenarioOf } from '../src/data/scenarios';
import { tertiasFountain } from '../src/data/text/cards';
import { MONTH } from '../src/data/year';
import { placeProblem } from '../src/sim/ground';
import { loadTown, saveTown } from '../src/sim/save';
import { bookOf, letterNow, scenarioGoals, scenarioReport } from '../src/sim/scenario';
import { buildScenario } from '../src/sim/scenarioTown';
import { shortWalks } from '../src/sim/shortWalk';
import { guide, openingCard } from '../src/sim/story';
import type { Town } from '../src/sim/town';
import { waterSupply } from '../src/sim/works';

const def = scenarioOf('the-second-handle');

test('the fountain remembers the last answer about this street', () => {
  const first = tertiasFountain([]).about;
  for (const [offer, who] of [
    ['early', 'Caesennius'],
    ['wait', 'town'],
  ]) {
    const answers = [`offer/${offer}`];
    expect(tertiasFountain(answers).about).toContain(who);
    for (const [deal, news] of [
      ['sell', '160 coins'],
      ['pass', 'sent'],
    ]) {
      const withGaius = [...answers, `terms/${deal}`];
      expect(tertiasFountain(withGaius).about).toContain(news);
      for (const [choice, cups] of [
        ['oven', 'Gaius'],
        ['yard', 'potters'],
        ['home', 'family'],
      ]) {
        const { about } = tertiasFountain([...withGaius, `cups/${choice}`]);
        expect(about).toContain(first);
        expect(about).toContain(cups);
        expect(about.split(/\s+/).length).toBeLessThanOrEqual(30);
      }
    }
  }
  expect(tertiasFountain([]).about).toBe(first);
});

function start() {
  const { town } = buildScenario(def);
  while (openingCard(town)) town.nextCard();
  return town;
}

function until(t: Town, month: number, letter?: string) {
  for (let i = t.state.tick; i < month * MONTH; i++) t.step();
  expect(t.state.tick).toBe(month * MONTH);
  expect(letterNow(t)?.id).toBe(letter);
}

function atCups() {
  const t = start();
  expect(t.place('fountain', 17, 25)).toBeTruthy();
  until(t, 4, 'offer');
  expect(t.answerLetter('wait')).toBe(true);
  expect(waterSupply(t)).toBe(4);
  until(t, 8, 'loaves');
  expect(t.answerLetter()).toBe(true);
  expect(waterSupply(t)).toBe(8);
  expect(t.place('fountain', 27, 25)).toBeTruthy();
  until(t, 12, 'terms');
  expect(t.answerLetter('pass')).toBe(true);
  until(t, 16);
  const place = guide(t)?.place;
  expect(place).toBeDefined();
  const home = t.bld(t.buildingAt[place!])!;
  expect(home.kind).toBe('plot');
  expect(shortWalks(t)(home)).toBe('far');
  expect(guide(t)!.task.split('. ')[0].length).toBeLessThanOrEqual(24);
  until(t, 20, 'cups');
  return t;
}

test('one fountain first, then an earlier second pipe in return for June', () => {
  const t = start();
  expect(waterSupply(t)).toBe(4);
  expect(t.place('fountain', 17, 25)).toBeTruthy();
  expect(placeProblem(t, 'fountain', 27, 25)).toBe('water');
  expect(t.place('fountain', 27, 25)).toBeFalsy();
  expect(t.undo()).toBe(true);
  until(t, 4, 'offer');
  expect(letterNow(t)?.says).toContain('short walk');
  expect(t.answerLetter('early')).toBe(true);
  expect(waterSupply(t)).toBe(4);
  expect(t.place('fountain', 17, 25)).toBeTruthy();
  until(t, 5);
  expect(waterSupply(t)).toBe(8);
  expect(t.place('fountain', 27, 25)).toBeTruthy();
  expect(t.place('fountain', 27, 28)).toBeFalsy();
});

test('a second channel already supplies the street, even without the shared cups', () => {
  const t = atCups();
  const tower = t.state.blds.find((b) => b.kind === 'conduit')!;
  tower.work!.done = 3;
  expect(waterSupply(t)).toBe(40);
  expect(letterNow(t)?.says).toContain('second channel');
  expect(t.answerLetter('home')).toBe(true);
  expect(waterSupply(t)).toBe(40);
  expect(t.place('fountain', 27, 28)).toBeTruthy();
});

test('common cups bring the third pipe now, private cups need until January', () => {
  const t = atCups();
  for (const answer of ['yard', 'oven', 'home']) {
    const copy = loadTown(saveTown(t)).town!;
    expect(copy.answerLetter(answer)).toBe(true);
    expect(waterSupply(copy)).toBe(answer === 'home' ? 8 : 12);
    if (answer === 'home') {
      expect(copy.place('fountain', 27, 28)).toBeFalsy();
      until(copy, 24);
    }
    expect(copy.place('fountain', 27, 28)).toBeTruthy();
  }
});

test('three quiet months earn a real early count without the December lamp', () => {
  const t = atCups();
  expect(t.answerLetter('yard')).toBe(true);
  expect(t.place('fountain', 27, 28)).toBeTruthy();
  until(t, 28);
  expect(t.countNow()).toBe(false);
  expect(guide(t)?.say).toContain('2 of 3');
  expect(guide(t)?.say).toContain('1 December 16 BCE');
  const copy = loadTown(saveTown(t)).town!;
  until(copy, 29);
  expect(guide(copy)?.counts).toBe(true);
  expect(copy.countNow()).toBe(true);
  expect(copy.countNow()).toBe(false);
  expect(bookOf(copy)!.result?.months).toBe(29);
  expect(scenarioReport(copy)?.isWon).toBe(true);
  expect(scenarioGoals(copy).find((g) => g.id === 'own')?.state).toBe('lost');
  expect(guide(copy)).toBeNull();
  until(t, 32, 'before');
  expect(t.countNow()).toBe(false);
  expect(guide(t)).toBeNull();
  expect(t.answerLetter()).toBe(true);
  expect(guide(t)?.counts).toBe(true);
  until(t, 35);
  expect(bookOf(t)!.goals.own).toBe('done');
});

test('a June visit never promises to count sooner than June', () => {
  const t = start();
  expect(t.place('fountain', 17, 25)).toBeTruthy();
  until(t, 4, 'offer');
  expect(t.answerLetter('early')).toBe(true);
  expect(t.place('fountain', 27, 25)).toBeTruthy();
  until(t, 8, 'loaves');
  expect(t.answerLetter()).toBe(true);
  until(t, 12, 'terms');
  expect(t.answerLetter('pass')).toBe(true);
  until(t, 20, 'cups');
  expect(t.answerLetter('yard')).toBe(true);
  expect(t.place('fountain', 27, 28)).toBeTruthy();
  until(t, 25);
  expect(guide(t)?.say).toContain('1 June 16 BCE');
  expect(guide(t)?.say).toContain('Caesennius');
  until(t, 28);
  expect(guide(t)?.say).toContain('Caesennius');
  expect(t.countNow()).toBe(false);
  until(t, 29);
  expect(scenarioReport(t)?.isWon).toBe(true);
  expect(bookOf(t)!.goals.own).toBe('lost');
});

test('losing a walk withdraws Count now, even while paused, and restarts the quiet months', () => {
  const t = atCups();
  expect(t.answerLetter('yard')).toBe(true);
  expect(t.place('fountain', 27, 28)).toBeTruthy();
  until(t, 29);
  expect(guide(t)?.counts).toBe(true);
  t.remove(28 * t.map.size + 27);
  expect(t.countNow()).toBe(false);
  expect(guide(t)?.counts).toBeFalsy();
  t.step();
  expect(t.undo()).toBe(true);
  expect(t.countNow()).toBe(false);
  expect(guide(t)?.counts).toBeFalsy();
  until(t, 32, 'before');
  expect(t.answerLetter()).toBe(true);
  until(t, 33);
  expect(t.countNow()).toBe(true);
});

// A hint when nothing gets better for two months: the first thing that holds the town back.

import { BUILDINGS } from '../../data/buildings';
import { EPISODES } from '../../data/episodes';
import { GOODS, LOAD } from '../../data/goods';
import { HINTS_PER_EPISODE, STUCK_TICKS } from '../../data/story';
import { WAITING } from '../../data/text';
import { HINT_LINES, type HintName } from '../../data/text/story';
import { waiting } from '../goods';
import { distancesFrom, doorsOf, tileAt } from '../ground';
import { missingNeeds } from '../homes';
import { MEASURES } from '../measures';
import type { Bld, Need, ToolName } from '../types';
import { type Facts, kindsOf } from './facts';
import { openStep, toolOf } from './steps';
import { toolsOf } from './tools';
import { addNotice } from './wall';

/** One number that grows with everything that a player would call better. */
function howGood({ t, story, homes, settledHomes, people }: Facts) {
  const quality = homes.reduce((sum, b) => sum + b.q * b.floors, 0);
  const stages = t.state.blds.reduce((sum, b) => sum + (b.site ? 0 : 1) + (b.work?.done ?? 0) * 5, 0);
  return people / 10 + quality + settledHomes + story.delivered / LOAD + stages + story.deeds.length;
}

const NEED_HINTS: Partial<Record<Need, HintName>> = {
  water: 'water',
  food: 'food',
  bread: 'bread',
  fountain: 'fountain',
  shrine: 'shrine',
  goods: 'goods',
};

/** The need that most homes miss for their next quality, and one of these homes. */
function commonNeed(f: Facts): { need: HintName; home: Bld } | undefined {
  const best = EPISODES[f.story.episode].bestHomes;
  const found = new Map<HintName, Bld[]>();
  for (const home of f.homes) {
    if (home.q >= best) continue;
    const hint = NEED_HINTS[missingNeeds(f.t, home, home.q + 1)[0]];
    if (hint) found.set(hint, [...(found.get(hint) ?? []), home]);
  }
  const [most] = [...found].sort((a, b) => b[1].length - a[1].length);
  return most && { need: most[0], home: most[1][0] };
}

interface Found {
  hint: HintName;
  at?: Bld;
}
/** The tool that each hint speaks about. A hint without one is always possible. */
const HINT_TOOLS: Partial<Record<HintName, ToolName>> = {
  plots: 'plot',
  water: 'well',
  food: 'food',
  fountain: 'fountain',
  shrine: 'shrine',
  goods: 'goods',
  bread: 'bakery',
  kiln: 'kiln',
  temple: 'temple',
  farm: 'farm',
};

/** What holds the town back. First what stops all buying, then what the guide asks for now, then the most urgent.
 * Nothing about tools that are not there yet. Empty = the player only has to wait. */
export function findHints(f: Facts): Found[] {
  const open = toolsOf(f);
  const now = toolOf(f, openStep(f));
  const rank = ({ hint }: Found) => (hint === 'credit' ? 0 : now && HINT_TOOLS[hint] === now ? 1 : 2);
  return troubles(f)
    .filter(({ hint }) => {
      const tool = HINT_TOOLS[hint];
      // "The man with the basket misses some homes" needs a man with a basket.
      return (!tool || open.includes(tool)) && (hint !== 'food' || kindsOf(f.t, 'food').length > 0);
    })
    .sort((a, b) => rank(a) - rank(b));
}

/** A workshop that has made enough holds nobody back. */
const RESTS = ['', WAITING.bread, ...GOODS.map(WAITING.full)];

/** Everything that holds the town back, the most urgent first. */
function troubles(f: Facts): Found[] {
  const { t, story } = f;
  const found: Found[] = [];
  const add = (hint: HintName, when: Bld | boolean | undefined) => {
    if (when) found.push(when === true ? { hint } : { hint, at: when });
  };
  const fromGate = distancesFrom(t, t.map.gate);
  const working = t.state.blds.filter((b) => BUILDINGS[b.kind].jobs && !b.site && !b.paused);
  const need = commonNeed(f);
  const isUrgent = need?.need === 'water' || need?.need === 'food';

  add('credit', f.money < t.creditLimit);
  add(
    'gate',
    kindsOf(t, 'plot').find((b) => !b.live && !doorsOf(t, b).some((door) => fromGate.stepsTo(door) >= 0)),
  );
  if (need && isUrgent) add(need.need, need.home);
  // A farm has no hands in winter, and that is as it should be.
  add(
    'hands',
    working.find((b) => !b.staffed && b.kind !== 'farm'),
  );
  add(
    'stage',
    t.state.blds.find((b) => b.work?.running && !b.paused && waiting(t, b)),
  );
  add(
    'waits',
    working.find((b) => b.staffed && b.kind !== 'farm' && !RESTS.includes(waiting(t, b))),
  );
  if (need && !isUrgent) add(need.need, need.home);

  const temple = kindsOf(t, 'temple')[0];
  for (const { hint, measure, of, onCredit } of EPISODES[story.episode].holds) {
    if (MEASURES[measure](f) >= of || (onCredit && f.money >= 0)) continue;
    add(hint, hint === 'temple' ? temple && !temple.work?.running && temple : true);
  }
  return found;
}

export function stepHints(f: Facts) {
  const { story, t } = f;
  const good = howGood(f);
  if (good > story.progress.best) story.progress = { best: good, tick: t.state.tick };
  if (story.ended || story.hints >= HINTS_PER_EPISODE) return;
  // Before the first plot the guide says enough.
  if (t.state.tick - story.progress.tick < STUCK_TICKS || !kindsOf(t, 'plot').length) return;
  // The same hint twice helps nobody, if there is another one.
  const all = findHints(f);
  const found = all.find(({ hint }) => !story.seen.includes(`hint-${hint}`)) ?? all[0];
  if (!found) return;
  story.seen.push(`hint-${found.hint}`);
  story.hints++;
  // The next hint also needs two months without any change.
  story.progress = { ...story.progress, tick: t.state.tick };
  addNotice(
    t,
    story,
    'hint',
    `hint-${found.hint}`,
    HINT_LINES[found.hint],
    found.at && tileAt(t, found.at.x, found.at.y),
  );
}

// "What stops me?" A row of the next rank opens, and says why it is not done: the most common reason first. Each reason
// leads to its place: the homes on the map in the right plan, a building, a tool in the hand, or a row of the ledger.
// The words about homes and buildings are those of their own panels.
import { FOOD_KINDS, FOOD_OFFERS } from '../data/freePlay';
import { BEST_QUALITY } from '../data/homes';
import { COMFORTABLE_HOMES } from '../data/rank';
import { BUILDING_NAMES, GOOD_NAMES, inSentence, NEED_REASONS, RANK_PAGE, RANK_WHY } from '../data/text';
import { missingNeeds } from '../sim/homes';
import { comfortableHomes, hasGoodTable, isComfortable, nextRank, type RankStep } from '../sim/rank';
import { spotFor } from '../sim/spots';
import { ownGoods, tradeRows } from '../sim/trade';
import type { Bld, Good, Kind, Need, ToolName } from '../sim/types';
import { joinedTrouble, lower } from './conclusions';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { causeOf, problemOf } from './home';
import { svg } from './icons';
import { openPage } from './ledger';
import { showHomes, showPlace } from './look';
import { openRow } from './pageTrade';
import { homeWants } from './surroundings';
import { hasTool } from './tools';
import { goToTrouble } from './troubles';

interface Reason {
  text: string;
  go: () => void;
}
const BEST = BEST_QUALITY;
/** So many reasons are enough to begin with. */
const MOST = 3;

let openStep: RankStep['what'] | undefined;
export const isStepOpen = (what: RankStep['what']) => what === openStep;
/** The last answers, for the click. */
let reasons: Reason[] = [];

export function afterRankHtml() {
  const { town } = game;
  const rows = whyHtml('homes');
  return html(
    `<p>${RANK_PAGE.good(comfortableHomes(town).length)}</p>`,
    town.state.freePlay?.restore?.asked && `<p>${RANK_PAGE.restore}</p>`,
    rows && `<table><tbody>${rows}</tbody></table>`,
  );
}

export function whyHtml(what: RankStep['what']) {
  reasons = REASONS[what]().slice(0, MOST);
  const rows = reasons.map(
    ({ text }, i) =>
      `<tr class="leads why" data-key="why-${i}" data-do="rank-why" data-why="${i}"><th scope="row" colspan="2"><button class="go">${text}</button></th><td class="end">${svg('next', 16)}</td></tr>`,
  );
  if (!rows.length && what === 'homes' && !nextRank(game.town)) return '';
  return (
    rows.join('') || `<tr class="why"><th scope="row" colspan="3"><span>${RANK_WHY.time}</span></th></tr>`
  );
}

// ---------- homes ----------
const homesNow = () => game.town.state.blds.filter((b) => b.kind === 'plot' && b.live);
/** What these homes miss for this quality. A home that misses two things counts for both. */
function needReasons(homes: Bld[], quality: number, only?: Need[]): Reason[] {
  const missing = new Map<Need, number[]>();
  for (const home of homes) {
    const needs = missingNeeds(game.town, home, quality);
    for (const need of needs) {
      if (only && !only.includes(need)) continue;
      // Cloth comes by itself when all the rest is there.
      if (need === 'cloth' && needs.length > 1) continue;
      missing.set(need, [...(missing.get(need) ?? []), home.id]);
    }
  }
  return [...missing]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([need, ids]) => ({
      text: `${RANK_WHY.homes(ids.length)}: ${NEED_REASONS[need]}`,
      go: () => {
        showHomes(ids, need);
        if (need === 'pleasant') commands.setTool(gardenToolFor(ids));
      },
    }));
}

/** What makes most of these places Pleasant, so that the player can plant it at once. */
function gardenToolFor(ids: number[]) {
  const { town } = game;
  const votes = new Map<ToolName, number>();
  for (const id of ids) {
    const home = town.bld(id);
    if (!home) continue;
    const { tool } = homeWants(town, home);
    votes.set(tool, (votes.get(tool) ?? 0) + 1);
  }
  const [best] = [...votes].sort((a, b) => b[1] - a[1]);
  return best && hasTool(best[0]) ? best[0] : 'hand';
}

/** Why no more people come: what the panel of each home says, and empty plots. */
function peopleReasons(): Reason[] {
  const { town } = game;
  const groups = new Map<string, number[]>();
  for (const home of town.state.blds) {
    if (home.kind !== 'plot') continue;
    const { text, isFine } = causeOf(home);
    if (!isFine) groups.set(text, [...(groups.get(text) ?? []), home.id]);
  }
  const list = [...groups]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([text, ids]) => {
      const says = `${RANK_WHY.homes(ids.length)}: ${lower(text.replace(/\.$/, ''))}`;
      const go = () => goToTrouble({ key: text, about: 'home', text: says, ids, why: text });
      return { text: says, go };
    });
  return [...list.slice(0, MOST - 1), { text: RANK_WHY.plots, go: () => commands.setTool('plot') }];
}

// ---------- food and sales ----------
/** Fields, huts and boats that stand still, and then the next one. */
function landReasons(): Reason[] {
  const { town } = game;
  const groups = new Map<string, Bld[]>();
  for (const b of town.state.blds) {
    const why = FOOD_KINDS.includes(b.kind) && problemOf(b);
    if (!why) continue;
    const key = `${b.kind} ${why}`;
    groups.set(key, [...(groups.get(key) ?? []), b]);
  }
  const idle = [...groups.values()].map((list): Reason => {
    const why = problemOf(list[0]).replace(/\.$/, '');
    const text = joinedTrouble(BUILDING_NAMES[list[0].kind], list.length, why);
    return {
      text,
      go: () => goToTrouble({ key: text, about: 'building', text, ids: list.map(({ id }) => id), why }),
    };
  });
  return [...idle, ...moreLand()];
}
function moreLand(): Reason[] {
  const { town } = game;
  for (const { tool, at } of FOOD_OFFERS[town.map.key] ?? []) {
    const near = town.map.sights?.[at]?.tile ?? town.map.places[at as keyof typeof town.map.places];
    const spot = near === undefined ? undefined : spotFor(town, tool, near);
    if (!spot) continue;
    const go = () => {
      commands.setTool(spot.street ? 'street' : tool);
      showPlace(spot.tile);
    };
    return [{ text: RANK_WHY.land(inSentence(tool as Kind)), go }];
  }
  return [];
}
function saleReasons(): Reason[] {
  const own = ownGoods(game.town);
  const rows = tradeRows(game.town).filter(({ good, way }) => way === 'sell' && own.includes(good));
  const goods = [...new Set(rows.map(({ good }) => good))];
  const list = goods.flatMap((good): Reason[] => {
    const mine = rows.filter((row) => row.good === good);
    const on = mine.filter(({ order }) => order.kind === 'sell');
    // One partner who takes it is enough.
    if (on.some(({ why }) => !why)) return [];
    const why = on.length ? lower(on[0].why) : RANK_WHY.noOrder;
    return [{ text: `${GOOD_NAMES[good]}: ${why}`, go: () => openTrade(good) }];
  });
  // What nobody ordered is one click away, so it stands first.
  const isOpenNow = ({ text }: Reason) => Number(text.endsWith(RANK_WHY.noOrder));
  return list.length
    ? list.sort((a, b) => isOpenNow(b) - isOpenNow(a))
    : [{ text: goods.length ? RANK_WHY.sells : RANK_WHY.nothing, go: () => openPage('goods') }];
}
function openTrade(good: Good) {
  openRow(good);
  openPage('goods');
}

function comfortReasons(): Reason[] {
  const homes = homesNow();
  if (nextRank(game.town) && homes.filter(isComfortable).length >= COMFORTABLE_HOMES) return [];
  // Help the Decent homes first. They have only one step to go.
  const reasons = [
    ...needReasons(
      homes.filter((home) => home.q === BEST - 1),
      BEST,
    ),
    ...needReasons(
      homes.filter((home) => home.q < BEST - 1),
      BEST,
    ),
  ];
  if (homes.length < COMFORTABLE_HOMES)
    reasons.push({ text: RANK_WHY.plots, go: () => commands.setTool('plot') });
  return reasons;
}

const REASONS: Record<RankStep['what'], () => Reason[]> = {
  people: peopleReasons,
  food: landReasons,
  trade: saleReasons,
  table: () => {
    const homes = homesNow().filter((home) => !hasGoodTable(home));
    const reasons = needReasons(homes, BEST, ['food', 'bread', 'variety']);
    return reasons.length ? reasons : peopleReasons();
  },
  homes: comfortReasons,
  comfort: comfortReasons,
};

onAction({
  'rank-step': (row) => {
    const what = row.dataset.step as RankStep['what'];
    openStep = openStep === what ? undefined : what;
    commands.refresh();
  },
  'rank-why': (row) => reasons[Number(row.dataset.why)]?.go(),
});

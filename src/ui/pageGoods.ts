// The page "Goods and trade": what do we keep, sell and buy?

import { EPISODES } from '../data/episodes';
import { LOAD, ROOM } from '../data/goods';
import { GOOD_NAMES, LEDGER, loadCount, loadsOf, months, WAITING } from '../data/text';
import { coinsOf } from '../sim/coins';
import { countPeople } from '../sim/homes';
import type { Good } from '../sim/types';
import { asideSection, gateLine, raftSection } from './asideGoods';
import { ask } from './ask';
import { goodsSay } from './conclusions';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { type PageHtml, placeRow } from './ledger';
import { isTraded, tradeTable } from './pageTrade';
import { newsSection } from './townOrder';
import { troublesNow } from './troubles';
import { goodPicture } from './workshop';

/** A stock that lasts longer than this is simply enough. */
const LONG = 24;
const MOST_KEPT = 8;
const MOST_MONTHS = 12;

/** The player built the first place that keeps goods. */
export const hasShelves = () => {
  const { town } = game;
  return town.state.blds.some((b) => ROOM[b.kind] && !town.isFixed(b));
};

export function goodsPage(): PageHtml {
  const { town } = game;
  // What the town never had is not in the table.
  const goods = town.rules.goods.filter((good) => {
    const { made, used } = ask.flow(town, good);
    return ask.stockOf(town, good) > 0 || made > 0 || used > 0 || isTraded(good);
  });
  // Somebody waits for it, and a cart cannot bring it either.
  const missing = town.rules.goods.filter(
    (good) => ask.stockOf(town, good) < LOAD && troublesNow().some(({ why }) => why === WAITING.goods(good)),
  );
  const sold = coinsOf(town).find(([kind]) => kind === 'sold')?.[1] ?? 0;
  return {
    says: goodsSay({ missing: missing.map((good) => GOOD_NAMES[good]), sold, any: goods.length > 0 }),
    body: town.state.freePlay
      ? html(asideSection(), raftSection(), gateLine(), newsSection(), tradeTable(goods, lastsOf))
      : html(goods.length > 0 && goodsTable(goods), town.state.story && merchantHtml()),
  };
}

function goodsTable(goods: Good[]) {
  const head = [LEDGER.store, LEDGER.made, LEDGER.used, LEDGER.lasts];
  return html(
    `<table class="goods"><thead><tr class="over"><th colspan="2"></th><th colspan="2" scope="colgroup"><span>${LEDGER.year}</span></th><th colspan="2"></th></tr>`,
    `<tr><th></th>${head.map((name) => `<th scope="col">${name}</th>`).join('')}<th></th></tr></thead>`,
    `<tbody>${goods.map(goodRow).join('')}</tbody></table>`,
  );
}
/** How long the stock lasts, at the pace of the last months. */
function lastsOf(good: Good) {
  const { town } = game;
  const { used } = ask.flow(town, good);
  const lived = Math.min(12, Math.max(1, town.month()));
  // In the story grain says the same as "Food" in the top bar, where bread counts too. In free play there is more to eat
  // than grain, so each row speaks for itself.
  const isFood = good === 'grain' && !!town.state.story && countPeople(town) > 0;
  if (!used && !isFood) return '–';
  const lasts = Math.floor(isFood ? ask.foodMonths(town) : ask.stockOf(town, good) / (used / lived));
  return lasts > LONG ? `${LONG}+ ${LEDGER.months}` : months(lasts);
}
function goodRow(good: Good) {
  const { town } = game;
  const { made, used } = ask.flow(town, good);
  const cells = [loadCount(ask.stockOf(town, good)), loadCount(made), loadCount(used), lastsOf(good)];
  const [most] = town.state.blds
    .filter((b) => b.stock[good])
    .sort((a, b) => (b.stock[good] ?? 0) - (a.stock[good] ?? 0));
  return placeRow(
    GOOD_NAMES[good],
    cells.map((cell) => `<td${cell === '0' || cell === '–' ? ' class="none"' : ''}>${cell}</td>`),
    most,
    goodPicture(good),
  );
}

// ---------- the merchant ----------
function merchantHtml() {
  const { policy, story } = game.town.state;
  const { potteryPrice, grainPrice } = EPISODES[story!.episode].start.merchant;
  return html(
    `<section class="merchant"><h2>${LEDGER.merchant}</h2><dl>`,
    `<div><dt>${svg('goods')}${LEDGER.buys}</dt><dd>${LEDGER.price(potteryPrice)}</dd></div>`,
    stepper(LEDGER.keep, 'keepPottery', policy.keepPottery, loadsOf(policy.keepPottery), MOST_KEPT),
    `<div><dt>${svg('grain')}${LEDGER.sells}</dt><dd>${LEDGER.price(grainPrice)}</dd></div>`,
    stepper(
      LEDGER.buyBelow,
      'buyBelow',
      policy.buyBelow,
      policy.buyBelow ? months(policy.buyBelow) : LEDGER.never,
      MOST_MONTHS,
    ),
    '</dl></section>',
  );
}
function stepper(name: string, key: 'keepPottery' | 'buyBelow', now: number, value: string, most: number) {
  const button = (by: number) =>
    `<button class="icon" data-do="policy" data-policy="${key}" data-value="${now + by}" aria-label="${by < 0 ? LEDGER.less(name) : LEDGER.more(name)}"${now + by < 0 || now + by > most ? ' disabled' : ''}>${svg(by < 0 ? 'less' : 'more', 16)}</button>`;
  return `<div><dt>${name}</dt><dd class="stepper">${button(-1)}<output>${value}</output>${button(1)}</dd></div>`;
}

onAction({
  policy: (button) => {
    game.town.setPolicy({ [button.dataset.policy!]: Number(button.dataset.value) });
    commands.refresh();
  },
});

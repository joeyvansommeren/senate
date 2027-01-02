// The same landscape and cut-out as Places. Routes are schematic, not distances or arrival times.
import { LOAD } from '../data/goods';
import { GOOD_NAMES, MONTH_NAMES, PARTNER_NAMES, TOWN_ORDER } from '../data/text';
import { ITALY as words } from '../data/text/screen';
import { BUYERS } from '../data/townOrder';
import { partnersOf } from '../data/trade';
import { canAnswer, isSentInTime, orderOfYear } from '../sim/townOrder';
import { tradeRows } from '../sim/trade';
import type { Partner, TradeRow, TradeTrip } from '../sim/types';
import { cornerOf, type Point, SITES } from '../view/italyShape';
import { cutTown } from '../view/townCut';
import { manifests, onRoad } from './cargo';
import { dateOfMonth, nameOfYear } from './dates';
import { asText, html, onAction } from './dom';
import { game } from './game';
import { italyLandscape } from './italyPage';
import { openPage } from './ledger';
import { orderDeadline, promiseDate } from './promises';
import { closeButton, closeScreen, refreshScreens, showScreen } from './screens';
import { loads } from './subjectCounts';

const width = 1152,
  height = 840;
const [left, top] = cornerOf(width, height);
const places: Record<Partner, Point> = {
  pisae: [414, 612],
  cortona: [936, 517],
  mediolanum: [448, 202],
  clavenna: [810, 150],
  volaterrae: [645, 539],
  perusia: [1054, 676],
  luca: [280, 405],
  bononia: [895, 323],
  ticinum: [241, 220],
  bergomum: [710, 239],
  puteoli: [1095, 791],
  massilia: [202, 735],
  utica: [420, 802],
  florentia: [690, 419],
  raetia: [1040, 153],
};
const position = ([x, y]: Point) => `left:${(100 * (x - left)) / width}%;top:${(100 * (y - top)) / height}%`;
let partner: Partner | undefined;
let landscape: Promise<string> | undefined;

function goods(rows: TradeRow[], way: TradeRow['way']) {
  const list = rows.filter((row) => row.way === way);
  return list.length
    ? `<h3>${way === 'sell' ? words.buys : words.sells}</h3><dl>${list.map((row) => `<dt>${GOOD_NAMES[row.good]}</dt><dd>${row.isShut ? words.closed : row.price}</dd>`).join('')}</dl>`
    : '';
}
let land = '';
export function prepareItaly() {
  landscape ??= italyLandscape(width, height).then(async (canvas) => {
    const img = new Image();
    img.src = canvas.toDataURL();
    await img.decode();
    land = img.src;
    return land;
  });
  // Without it the map shows its towns on plain paper, and the next look asks again.
  landscape.catch(() => {
    landscape = undefined;
  });
  return landscape;
}
function setOut(trip: TradeTrip) {
  return [trip.month && MONTH_NAMES[trip.month - 1], nameOfYear(game.town, trip.year)]
    .filter(Boolean)
    .join(' ');
}
function manifest(who: Partner) {
  const { town } = game;
  return manifests(town)
    .filter(({ trip: t }) => t.partner === who)
    .map(({ trip: t, goods }) => {
      return `<div class="load">${words.left} ${setOut(t)}${goods.map(([good, n]) => (n ? `<p><b aria-hidden="true">${'◆'.repeat(Math.ceil(n / LOAD))}</b> ${GOOD_NAMES[good]} · ${loads(n)}</p>` : '')).join('')}</div>`;
    })
    .join('');
}
function details(who: Partner) {
  const { town } = game;
  const rows = tradeRows(town).filter((row) => row.partner === who);
  const order = orderOfYear(town);
  const wish =
    order?.partner === who &&
    ((order.state === 'asked' && canAnswer(town)) || (order.state === 'taken' && !isSentInTime(town, order)));
  return html(
    `<h2>${PARTNER_NAMES[who]}</h2><p>${BUYERS[who]}</p>`,
    wish &&
      `<div class="wish">${TOWN_ORDER.amount(order)}<p>${promiseDate(orderDeadline(order), town)}</p><button data-do="italy-order">${words.order}</button></div>`,
    `<p class="dim">${words.year}</p>`,
    goods(rows, 'sell'),
    goods(rows, 'buy'),
    manifest(who),
  );
}
function button(who: Partner, style = '') {
  return `<button style="${style}" data-do="partner" data-partner="${who}" aria-pressed="${partner === who}">${PARTNER_NAMES[who]}</button>`;
}
export function showItaly() {
  const { town, view } = game;
  partner = undefined;
  const site = SITES.find((s) => s.key === town.map.key) ?? SITES.at(-1)!;
  const cut = cutTown(view, town, site, 0);
  const centre: Point = cut?.ties.middle ?? site.spots[0];
  const partners = town.state.freePlay ? partnersOf(town.map) : [];
  const paths = partners
    .map((who) => {
      const [x, y] = places[who];
      return `<path d="M${centre.join(' ')} L${x} ${y}"/>`;
    })
    .join('');
  const loadsOnRoad = partners.flatMap((who) => {
    const [x, y] = places[who];
    const goods = manifests(town)
      .filter(({ trip: t }) => t.partner === who)
      .flatMap(({ trip: t, goods }) =>
        goods.flatMap(([good, n]) =>
          Array<string>(Math.ceil(n / LOAD)).fill(`${GOOD_NAMES[good]} · ${setOut(t)}`),
        ),
      );
    return goods.map((description, i) => {
      const f = 0.28 + (0.44 * (i + 1)) / (goods.length + 1);
      const at: Point = [centre[0] + (x - centre[0]) * f, centre[1] + (y - centre[1]) * f];
      return `<i class="cargo" title="${description}" aria-label="${description}" role="img" style="${position(at)}">◆</i>`;
    });
  });
  const render = () => {
    const panel = partner
      ? details(partner)
      : `<h2>${words.routes}</h2><p>${words.onRoad} · ${onRoad(town)}</p>${partners.map((p) => button(p) + manifest(p)).join('') || words.none}`;
    return html(
      `<header><h1>${words.title}</h1>${dateOfMonth(town, town.month())}${closeButton('italy')}</header>`,
      `<div class="landscape">`,
      land && `<img class="land" src="${land}" alt="">`,
      `<svg viewBox="${left} ${top} ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><g stroke="#fff4d6" stroke-width="8">${paths}</g><g stroke="#77392a" stroke-dasharray="10 6" stroke-width="5">${paths}</g></svg>`,
      ...loadsOnRoad,
      cut &&
        `<img class="settlement" src="${cut.url}" alt="" style="${position(centre)};width:${(100 * cut.width) / width}%">`,
      `<strong style="${position(centre)}">${asText(town.map.name)}</strong>`,
      ...partners.map((who) => button(who, position(places[who]))),
      `</div><article aria-live="polite">${panel}</article>`,
    );
  };
  showScreen({
    id: 'italy',
    label: words.title,
    html: render,
    light: true,
    stopsClock: true,
    escape: () => closeScreen('italy'),
  });
  if (!land) prepareItaly().then(refreshScreens, () => {});
}
onAction({
  italy: showItaly,
  partner: ({ dataset }) => {
    const who = dataset.partner as Partner;
    partner = who === partner ? undefined : who;
    refreshScreens();
  },
  'italy-order': () => {
    closeScreen('italy');
    openPage('goods');
    document.querySelector('#ledger .year-order')?.scrollIntoView({ block: 'nearest' });
  },
});

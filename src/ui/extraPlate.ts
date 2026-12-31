// The question stays with the family's second entry and follows the newest page until it has an answer.
import { BENCH_RETURN } from '../data/annals';
import { dateName, MONTH_NAMES } from '../data/text';
import { PLATE } from '../data/text/plate';
import { annalDate } from '../sim/annals';
import { pieceAt } from '../sim/beautyLayout';
import { answerBench, benchSites, hasDoor, siteKey } from '../sim/bench';
import { pictureOf } from '../view/art';
import { html, onAction } from './dom';
import { commands, game } from './game';
import { svg } from './icons';
import { showPlace } from './look';
import { sayNow } from './notices';

const dateOf = (at: number) => {
  const { month, year } = annalDate(at);
  return dateName(MONTH_NAMES[month - 1], year);
};

export function plateEntry(year: number, latest: boolean) {
  const { town } = game;
  const gift = town.state.freePlay?.bench;
  if (!gift) return '';
  const { family, offered, placed, ending } = gift;
  const entry = annalDate(offered).year - 1;
  const returnDate = placed && placed.month + BENCH_RETURN;
  if (
    year !== entry &&
    !(latest && !ending) &&
    !(ending && returnDate && year === annalDate(returnDate).year - 1)
  )
    return '';
  const { url } = pictureOf('gbench_1_1_0');
  const sites = benchSites(town);
  return html(
    '<section class="family-bench">',
    `<header><img src="${url}" alt=""><div><h2>${PLATE.title}</h2><span>${PLATE.gift(family)}</span></div></header>`,
    !placed &&
      !ending &&
      html(
        `<p class="dim">${PLATE.detail(family)}</p>`,
        `<p>“${sites.length ? PLATE.asks : hasDoor(town, family) ? PLATE.waits : PLATE.tents}”</p>`,
        sites
          .map((site, index) =>
            html(
              '<div class="bench-site">',
              `<div><button data-do="give-bench" data-key="${siteKey(site)}" data-site="${siteKey(site)}">${PLATE.location(sites, index)}</button>`,
              `<button class="link" data-do="see-bench" data-place="${site.tile}">${svg('pin', 16)}${PLATE.show}</button></div>`,
              `<span>${PLATE.gain(site)}</span></div>`,
            ),
          )
          .join(''),
      ),
    placed && `<p><b>${dateOf(placed.month)}</b> · ${PLATE.held[placed.by]}</p>`,
    ending && `<p>${returnDate ? `<b>${dateOf(returnDate)}</b> · ` : ''}${PLATE.returned(gift)}</p>`,
    placed &&
      pieceAt(town, placed.tile)?.id === placed.id &&
      `<button class="link" data-do="see-bench" data-place="${placed.tile}">${svg('pin', 16)}${PLATE.show}</button>`,
    '</section>',
  );
}

onAction({
  'give-bench': (button) => {
    if (!answerBench(game.town, button.dataset.site!)) sayNow(PLATE.changed);
    commands.refresh();
  },
});

export function showBench(tile: number) {
  const site = benchSites(game.town).find((s) => s.tile === tile);
  showPlace(tile);
  if (site) sayNow(PLATE.gain(site), { page: 'annals', words: PLATE.open });
}

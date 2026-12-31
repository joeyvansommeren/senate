import { COUNCIL } from '../data/council';
import { COUNCIL_NAMES, COUNCIL_WORDS, exactLoads } from '../data/text';
import { STREETS } from '../data/text/twoStreets';
import { offerOf } from '../sim/council';
import type { Town } from '../sim/town';
import { streetsNow } from '../sim/twoStreets';
import type { Council } from '../sim/types';
import { asText, html } from './dom';
import { faceSvg } from './faces';
import { svg } from './icons';

/** One price for the same work. Use the doors and needs as they are when the player opens the card. */
export function streetCard(t: Town, council: Council) {
  const { asks } = council;
  const streets = streetsNow(t, council);
  const price = offerOf(t, asks[0]);
  if (!price || !streets) {
    const short = price && t.state.money - price.coins < COUNCIL.keeps;
    const reason = price?.why || (short ? STREETS.keep(COUNCIL.keeps) : STREETS.changed);
    return `<p class="warn">${asText(reason)}</p>`;
  }
  const gains = STREETS.gains(streets[0], streets[1]);
  return html(
    `<p class="lead">${STREETS.choose(price.coins, exactLoads(price.goods.wood!))}</p>`,
    '<div class="asks two">',
    ...asks.map(({ member, place }, i) => {
      const family = streets[i]!.family!;
      const { name } = COUNCIL_NAMES[member];
      // The higher number is bold, so that the eye finds what speaks for each street.
      const rows = gains[i].map(({ of, count, says }, line) => {
        const isMore = count > gains[1 - i][line].count;
        return `<li data-of="${of}"${isMore ? ' class="more"' : ''}><b>${count}</b><span>${says}</span></li>`;
      });
      return html(
        `<section data-key="${member}"><header>${faceSvg(member, name, 72)}<div><h1>${STREETS.title(family)}</h1><small>${STREETS.represents(name)}</small></div></header>`,
        `<blockquote><p>${STREETS.voice(i, family)}</p></blockquote>`,
        `<ul class="gains">${rows.join('')}</ul>`,
        `<div class="buttons"><button class="main" data-do="do-council" data-ask="${i}">${STREETS.give(family)}</button>`,
        `<button class="show" data-do="show-council" data-place="${place}">${svg('pin')}${COUNCIL_WORDS.show}</button></div></section>`,
      );
    }),
    '</div>',
  );
}
